# Auto-deploy script for local Windows server behind Caddy (port 80 -> 127.0.0.1:3000).
# Schedule via Windows Task Scheduler every 1-2 minutes.
param(
  [string]$Remote = "origin",
  [string]$Branch = "deploy",
  [int]$Port = 3000
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

$LogDir = Join-Path $RepoRoot "logs"
if (-not (Test-Path $LogDir)) { New-Item -ItemType Directory -Path $LogDir | Out-Null }
$LogFile = Join-Path $LogDir "auto-deploy.log"
$LockFile = Join-Path $LogDir "auto-deploy.lock"

function Write-Log([string]$Message) {
  $ts = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
  Add-Content -Path $LogFile -Value "[$ts] $Message"
}

if (Test-Path $LockFile) {
  $age = (Get-Date) - (Get-Item $LockFile).LastWriteTime
  if ($age.TotalMinutes -lt 10) { exit 0 }
  Remove-Item $LockFile -Force
}

Set-Content -Path $LockFile -Value $PID
try {
  git fetch $Remote $Branch 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) {
    Write-Log "ERROR: git fetch $Remote $Branch failed"
    exit 1
  }

  $LocalCommit = (git rev-parse HEAD).Trim()
  $RemoteCommit = (git rev-parse "$Remote/$Branch").Trim()
  if ($LocalCommit -eq $RemoteCommit) { exit 0 }

  # Never overwrite uncommitted tracked edits on the server PC.
  git diff --quiet
  if ($LASTEXITCODE -ne 0) {
    Write-Log "SKIP: uncommitted changes in working tree; skipping pull ($LocalCommit -> $RemoteCommit)"
    exit 0
  }
  git diff --cached --quiet
  if ($LASTEXITCODE -ne 0) {
    Write-Log "SKIP: staged uncommitted changes; skipping pull ($LocalCommit -> $RemoteCommit)"
    exit 0
  }

  Write-Log "Updating $LocalCommit -> $RemoteCommit"
  $ChangedFiles = git diff --name-only $LocalCommit $RemoteCommit

  git pull --ff-only $Remote $Branch 2>&1 | ForEach-Object { Write-Log $_ }
  if ($LASTEXITCODE -ne 0) {
    Write-Log "ERROR: git pull --ff-only failed"
    exit 1
  }

  if ($ChangedFiles -contains "pnpm-lock.yaml") {
    Write-Log "pnpm-lock.yaml changed; running pnpm install --frozen-lockfile"
    pnpm install --frozen-lockfile 2>&1 | ForEach-Object { Write-Log $_ }
    if ($LASTEXITCODE -ne 0) {
      Write-Log "ERROR: pnpm install failed"
      exit 1
    }
  }

  Write-Log "Running pnpm build"
  pnpm build 2>&1 | ForEach-Object { Write-Log $_ }
  if ($LASTEXITCODE -ne 0) {
    Write-Log "ERROR: pnpm build failed; keeping previous server running"
    exit 1
  }

  # Restart Node server on $Port (Caddy keeps running and reconnects automatically).
  $Existing = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique
  foreach ($procId in $Existing) {
    Write-Log "Stopping old server PID $procId on port $Port"
    Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
  }
  Start-Sleep -Seconds 1

  $OutLog = Join-Path $LogDir "backend-out.log"
  $ErrLog = Join-Path $LogDir "backend-err.log"
  $env:PORT = "$Port"
  Start-Process -FilePath "node" `
    -ArgumentList "dist/server/node-build.mjs" `
    -WorkingDirectory $RepoRoot `
    -RedirectStandardOutput $OutLog `
    -RedirectStandardError $ErrLog `
    -WindowStyle Hidden

  Write-Log "SUCCESS: Deployed $RemoteCommit and restarted server on port $Port"
}
finally {
  if (Test-Path $LockFile) { Remove-Item $LockFile -Force }
}
