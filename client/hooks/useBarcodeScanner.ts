import { useEffect, useRef } from "react";
import { cleanScannedBarcode } from "@/lib/barcode";

export interface UseBarcodeScannerOptions {
  /** Callback fired when a valid barcode is scanned */
  onScan: (barcode: string) => void;
  /** Minimum length of barcode (default: 3) */
  minLen?: number;
  /** Maximum inter-character arrival time in milliseconds for hardware scanner detection (default: 150ms) */
  maxIntervalMs?: number;
  /** Cooldown time in ms between duplicate scans of the exact same barcode (default: 1800ms) */
  duplicateCooldownMs?: number;
  /** Whether the scanner listener is currently enabled (default: true) */
  enabled?: boolean;
  /** If true, prevents scanner input from being captured when a normal input element is focused unless it's a scanner burst (default: true) */
  ignoreWhenInputFocused?: boolean;
  /** Custom filter regex or validator */
  validate?: (code: string) => boolean;
  /** Priority level: higher priority handlers (e.g. modals at 10) intercept scans before root page (0). Default: 0 */
  priority?: number;
}

interface ScannerRegistration {
  id: number;
  priority: number;
  minLen: number;
  maxIntervalMs: number;
  duplicateCooldownMs: number;
  ignoreWhenInputFocused: boolean;
  validate?: (code: string) => boolean;
  onScanRef: React.MutableRefObject<(barcode: string) => void>;
}

// Global registry of all active scanner hook instances across the application
const registeredScanners: ScannerRegistration[] = [];
let nextScannerId = 1;

let globalBuffer = "";
let lastKeyTime = 0;
let isScannerBurst = false;
let charCountBurst = 0;
let resetTimer: ReturnType<typeof setTimeout> | null = null;
let burstFlushTimer: ReturnType<typeof setTimeout> | null = null;
let globalLastScannedBarcode = "";
let globalLastScanEpoch = 0;
let isGlobalListenerAttached = false;
let focusedInputElement: (HTMLInputElement | HTMLTextAreaElement) | null = null;
let valueBeforeBurst = "";

function dispatchCandidate(
  candidate: string,
  isInputElement: boolean | null,
  wasBurst: boolean,
  e?: KeyboardEvent
) {
  if (!candidate) return;

  const sortedScanners = [...registeredScanners].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.id - a.id;
  });

  for (const scanner of sortedScanners) {
    if (candidate.length < scanner.minLen) continue;
    if (isInputElement && !wasBurst && scanner.ignoreWhenInputFocused) continue;
    if (scanner.validate && !scanner.validate(candidate)) continue;

    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    const nowEpoch = Date.now();
    const cooldown = scanner.duplicateCooldownMs ?? 400;
    if (
      globalLastScannedBarcode === candidate &&
      nowEpoch - globalLastScanEpoch < cooldown
    ) {
      return;
    }

    globalLastScannedBarcode = candidate;
    globalLastScanEpoch = nowEpoch;
    scanner.onScanRef.current(candidate);
    return;
  }
}

function clearScanBuffers() {
  globalBuffer = "";
  isScannerBurst = false;
  charCountBurst = 0;
  focusedInputElement = null;
  valueBeforeBurst = "";
}

function handleGlobalKeyDown(e: KeyboardEvent) {
  if (registeredScanners.length === 0 || !e || !e.key || typeof e.key !== "string") return;

  const target = e.target as HTMLElement | null;
  const isInputElement =
    target &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.getAttribute("contenteditable") === "true");

  const now = performance.now();
  const elapsed = now - lastKeyTime;
  lastKeyTime = now;

  if (resetTimer) {
    clearTimeout(resetTimer);
    resetTimer = null;
  }
  if (burstFlushTimer) {
    clearTimeout(burstFlushTimer);
    burstFlushTimer = null;
  }
  resetTimer = setTimeout(clearScanBuffers, 1000);

  // Handle Enter or Tab (Scanner gun termination suffix)
  if (e.key === "Enter" || e.key === "Tab") {
    const rawCandidate = globalBuffer.trim();
    const candidate = cleanScannedBarcode(rawCandidate);
    const wasBurst = isScannerBurst && charCountBurst >= 3;
    clearScanBuffers();
    dispatchCandidate(candidate, isInputElement, wasBurst, e);
    return;
  }

  // Ignore modifiers and special control keys (Alt, Shift, Ctrl, Meta, etc.)
  if (
    !e.key ||
    typeof e.key !== "string" ||
    e.key.length > 1 ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey
  ) {
    return;
  }

  // Detect hardware scanner typing speed (hardware scanners transmit at 5-120ms per character)
  const maxInterval = registeredScanners.length > 0
    ? Math.max(...registeredScanners.map((s) => s.maxIntervalMs))
    : 150;

  if (elapsed > maxInterval) {
    // Gap too long: human typing or first character of a scanner burst
    globalBuffer = e.key;
    isScannerBurst = false;
    charCountBurst = 1;
    focusedInputElement = null;
    valueBeforeBurst = "";
  } else {
    // Fast burst typical of hardware barcode scanners
    globalBuffer += e.key;
    charCountBurst += 1;
    if (charCountBurst >= 3) {
      isScannerBurst = true;
    }
  }

  // Fallback for scanner guns not configured with an Enter/Tab suffix (outside text inputs)
  if (!isInputElement && isScannerBurst && charCountBurst >= 6) {
    burstFlushTimer = setTimeout(() => {
      const candidate = cleanScannedBarcode(globalBuffer.trim());
      clearScanBuffers();
      dispatchCandidate(candidate, false, true);
    }, 250);
  }
}

/**
 * Programmatically simulates a barcode scan to the highest priority active scanner handler.
 */
export function simulateBarcodeScan(rawCode: string): boolean {
  const candidate = cleanScannedBarcode(rawCode);
  if (!candidate || registeredScanners.length === 0) return false;

  const sortedScanners = [...registeredScanners].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.id - a.id;
  });

  for (const scanner of sortedScanners) {
    if (candidate.length < scanner.minLen) continue;
    if (scanner.validate && !scanner.validate(candidate)) continue;
    scanner.onScanRef.current(candidate);
    return true;
  }
  return false;
}

/**
 * High-performance centralized global barcode and QR scanner hook for USB, 2.4GHz Wireless, and Bluetooth scanner guns.
 * Differentiates between human typing (>250ms/char) and scanner gun burst typing (<200ms/char).
 * Supports priority stacking so modals (priority 10) cleanly intercept scans without duplicate lockouts with root page (priority 0).
 */
export function useBarcodeScanner({
  onScan,
  minLen = 3,
  maxIntervalMs = 150,
  duplicateCooldownMs = 400,
  enabled = true,
  ignoreWhenInputFocused = true,
  validate,
  priority = 0,
}: UseBarcodeScannerOptions) {
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const idRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled) return;

    const id = nextScannerId++;
    idRef.current = id;

    const registration: ScannerRegistration = {
      id,
      priority,
      minLen,
      maxIntervalMs,
      duplicateCooldownMs,
      ignoreWhenInputFocused,
      validate,
      onScanRef,
    };

    registeredScanners.push(registration);

    if (!isGlobalListenerAttached && typeof window !== "undefined") {
      window.addEventListener("keydown", handleGlobalKeyDown, true);
      isGlobalListenerAttached = true;
    }

    return () => {
      const idx = registeredScanners.findIndex((s) => s.id === id);
      if (idx !== -1) {
        registeredScanners.splice(idx, 1);
      }
      if (registeredScanners.length === 0 && isGlobalListenerAttached && typeof window !== "undefined") {
        window.removeEventListener("keydown", handleGlobalKeyDown, true);
        isGlobalListenerAttached = false;
        if (resetTimer) {
          clearTimeout(resetTimer);
          resetTimer = null;
        }
        if (burstFlushTimer) {
          clearTimeout(burstFlushTimer);
          burstFlushTimer = null;
        }
      }
    };
  }, [enabled, priority, minLen, maxIntervalMs, duplicateCooldownMs, ignoreWhenInputFocused, validate]);
}
