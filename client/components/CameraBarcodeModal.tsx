import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { useSonner } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Camera, AlertCircle, CheckCircle2 } from "lucide-react";

interface CameraBarcodeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScan: (barcode: string) => void;
  targetLabel?: string;
}

const READER_ID = "global-camera-barcode-reader";

export const CameraBarcodeModal: React.FC<CameraBarcodeModalProps> = ({
  open,
  onOpenChange,
  onScan,
  targetLabel = "Active Stage",
}) => {
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const lastScanRef = useRef<{ code: string; time: number }>({ code: "", time: 0 });
  const [error, setError] = useState<string | null>(null);
  const [lastCode, setLastCode] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const { toasts } = useSonner();
  const latestToast = open && toasts.length > 0 ? toasts[toasts.length - 1] : null;

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    let scanner: Html5Qrcode | null = null;
    setError(null);
    setStarting(true);

    const startTimer = setTimeout(async () => {
      if (cancelled) return;
      const el = document.getElementById(READER_ID);
      if (!el) {
        setError("Camera container failed to initialize.");
        setStarting(false);
        return;
      }

      try {
        scanner = new Html5Qrcode(READER_ID, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.ITF,
            Html5QrcodeSupportedFormats.QR_CODE,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.EAN_13,
          ],
          verbose: false,
        });

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 280, height: 140 },
          },
          (decodedText) => {
            const code = String(decodedText || "").trim();
            if (!code) return;
            const now = Date.now();
            // 2s cooldown per code so holding the camera steady does not double-scan
            if (lastScanRef.current.code === code && now - lastScanRef.current.time < 2000) {
              return;
            }
            lastScanRef.current = { code, time: now };
            setLastCode(code);
            onScanRef.current(code);
          },
          () => {
            // Ignore per-frame decode misses
          }
        );
      } catch (err: any) {
        if (!cancelled) {
          const msg = err?.message || String(err || "Unable to access camera.");
          setError(
            `${msg} — Phone browsers require HTTPS (or localhost) and camera permission.`
          );
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(startTimer);
      const instance = scanner;
      scanner = null;
      if (instance) {
        instance
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              instance.clear();
            } catch {}
          });
      }
    };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-camera-scanner="true"
        className="max-w-md max-h-[92vh] overflow-y-auto bg-white text-slate-900 border-slate-200 shadow-2xl"
      >
        <DialogHeader className="border-b border-slate-200 pb-3">
          <DialogTitle className="text-base font-black flex items-center gap-2">
            <Camera className="w-5 h-5 text-teal-600" />
            <span>Temporary Camera Scanner</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="text-xs font-bold text-slate-600 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between">
            <span>Active Stage:</span>
            <span className="font-mono font-black text-teal-700">{targetLabel}</span>
          </div>

          {/* Mirror active Sonner toast inside the temporary camera modal so phone testers always see it */}
          {latestToast && (
            <div
              role="status"
              aria-live="polite"
              className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs font-bold ${
                latestToast.type === "success"
                  ? "bg-emerald-600 border-emerald-700 text-white"
                  : latestToast.type === "error" || latestToast.type === "warning"
                  ? "bg-red-600 border-red-700 text-white"
                  : "bg-blue-600 border-blue-700 text-white"
              }`}
            >
              {latestToast.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 break-words">
                <div>
                  {typeof latestToast.title === "function" ? latestToast.title() : latestToast.title}
                </div>
                {latestToast.description && (
                  <div className="font-medium opacity-90 mt-0.5">
                    {typeof latestToast.description === "function"
                      ? latestToast.description()
                      : latestToast.description}
                  </div>
                )}
              </div>
            </div>
          )}

          <div
            id={READER_ID}
            className="w-full min-h-[240px] rounded-xl overflow-hidden bg-slate-900"
          />

          {starting && (
            <p className="text-xs text-center text-slate-500 font-medium">
              Starting camera... Allow permission if prompted.
            </p>
          )}

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {lastCode && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-mono font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">Last scanned: {lastCode}</span>
            </div>
          )}

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Scans go straight to the active stage handler (Cutting, Polishing, Pairing, DGU, Lamination, IGU / Auto Clave Packing, Finished). Supports Code 128, ITF, QR, Code 39, and EAN-13.
          </p>

          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full font-bold text-xs rounded-xl"
          >
            Close Camera
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
