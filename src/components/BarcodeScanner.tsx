"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";
import { Button, ErrorBox } from "./ui";

type Controls = { stop: () => void };

/** Camera access is requested only after the user presses "Start camera". No frames are stored or uploaded. */
export function BarcodeScanner({ onDetect }: { onDetect: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<Controls | null>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => { controlsRef.current?.stop(); controlsRef.current = null; setActive(false); }, []);
  useEffect(() => stop, [stop]);

  async function start() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) { setError("Camera scanning isn't available in this browser or requires HTTPS. Enter the barcode manually instead."); return; }
    try {
      const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
      const hints = new Map();
      hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.ITF]);
      const reader = new BrowserMultiFormatReader(hints);
      setActive(true);
      const controls = await reader.decodeFromConstraints({ video: { facingMode: { ideal: "environment" } } }, videoRef.current!, (result, _err, c) => {
        if (result) { c.stop(); controlsRef.current = null; setActive(false); onDetect(result.getText()); }
      });
      controlsRef.current = controls;
    } catch (e) {
      setActive(false);
      const name = e instanceof DOMException ? e.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") setError("Camera permission was denied. Allow camera access in your browser settings, or enter the barcode manually.");
      else if (name === "NotFoundError" || name === "OverconstrainedError") setError("No camera was found on this device. Enter the barcode manually.");
      else if (name === "NotReadableError") setError("The camera is in use by another app. Close it and retry.");
      else setError("Couldn't start the camera. Please retry or enter the barcode manually.");
    }
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-ink-900">
        <video ref={videoRef} className="h-full w-full object-cover" muted playsInline aria-label="Camera preview" />
        {!active && <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-ink-400"><CameraOff className="h-8 w-8" aria-hidden /><p className="text-sm">Camera is off</p></div>}
        {active && <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-brand-500/80" aria-hidden />}
      </div>
      {error && <ErrorBox message={error} onRetry={() => void start()} />}
      {active ? <Button variant="secondary" onClick={stop}>Stop camera</Button> : <Button onClick={() => void start()}><Camera className="h-4 w-4" aria-hidden />Start camera</Button>}
    </div>
  );
}
