# Auto-deploy script for the local Windows server behind Caddy.
#
# Pulls the deploy branch, installs/builds when needed, then restarts the
# Node backend so the new build is served. The Caddy reverse proxy (service
# "GlassApp-Caddy") is intentionally left running the whole time; only the
# backend service ("GlassApp-Backend") is restarted.
#
# Schedule via Windows Task Scheduler every 1-2 minutes.
param(
  [string]$Remote = "sejal",
  [string]$Branch = "deploy",
  [int]$Port = 8000,
  [string]$ServiceName = "GlassApp-Backend"
)

$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

$LogDir = Join-Path $RepoRoot "logs"
if (-not (Test-Path $LogDir)) { New-Item -ItemType Directory -Path $LogDir | Out-Null }
$LogFile = Join-Path $RepoRoot "logs\auto-deploy.log"
$LockFile = Join-Path $RepoRoot "logs\auto-deploy.lock"

function Write-Log([string]$Message) {
  $ts = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
  Add-Content -Path $LogFile -Value "[$ts] $Message"
}

# IMPORTANT: do NOT set $ErrorActionPreference = "Stop" here.
# Under Windows PowerShell 5.1, redirecting a native command's stderr with
# "2>&1" while ErrorActionPreference is "Stop" turns git's normal progress
# output (e.g. "From https://...") into a terminating NativeCommandError and
# kills the script on the very first git fetch. Native command failures are
# handled explicitly via $LASTEXITCODE checks below instead.
$ErrorActionPreference = "Continue"

# Skip if another run is already in progress. A stale lock older than 10
# minutes is reclaimed (e.g. after an unexpected crash).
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

  git pull --ff-only $Remote $Branch 2>&1 | ForEach-Object { Write-Log "$_" }
  if ($LASTEXITCODE -ne 0) {
    Write-Log "ERROR: git pull --ff-only failed"
    exit 1
  }

  if ($ChangedFiles -contains "pnpm-lock.yaml") {
    Write-Log "pnpm-lock.yaml changed; running pnpm install --frozen-lockfile"
    pnpm install --frozen-lockfile 2>&1 | ForEach-Object { Write-Log "$_" }
    if ($LASTEXITCODE -ne 0) {
      Write-Log "ERROR: pnpm install failed"
      exit 1
    }
  }

  Write-Log "Running pnpm build"
  pnpm build 2>&1 | ForEach-Object { Write-Log "$_" }
  if ($LASTEXITCODE -ne 0) {
    Write-Log "ERROR: pnpm build failed; keeping previous server running"
    exit 1
  }

  # --- Restart the backend -------------------------------------------------
  # This server runs the Node backend as a Windows service (GlassApp-Backend)
  # behind the Caddy reverse proxy (GlassApp-Caddy). Restart the backend
  # service and leave Caddy running. If the service is not present (e.g. a
  # different host), fall back to restarting the process on $Port.
  $backend = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
  if ($backend) {
    Write-Log "Restarting Windows service '$ServiceName' (Caddy left running)"
    Restart-Service -Name $ServiceName -Force
    $state = "Unknown"
    foreach ($i in 1..15) {
      Start-Sleep -Seconds 1
      $state = (Get-Service -Name $ServiceName -ErrorAction SilentlyContinue).Status
      if ($state -eq "Running") { break }
    }
    if ($state -eq "Running") {
      Write-Log "SUCCESS: Deployed $RemoteCommit; '$ServiceName' is Running"
    } else {
      Write-Log "ERROR: '$ServiceName' restart left it in status '$state'"
      exit 1
    }
  } else {
    Write-Log "WARNING: service '$ServiceName' not found; falling back to port $Port restart"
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

    Write-Log "SUCCESS: Deployed $RemoteCommit and started server on port $Port"
  }
}
finally {
  if (Test-Path $LockFile) { Remove-Item $LockFile -Force }
}