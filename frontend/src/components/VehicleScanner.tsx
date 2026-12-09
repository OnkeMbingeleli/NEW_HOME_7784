import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Camera, ImagePlus, Loader2, ScanLine, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { parseVehicleQr } from "@/lib/vehicle-qr";
import { resolveVehicleQr } from "@/lib/scan.functions";

export function VehicleScanner({
  onScan,
  onRawScan,
  mode = "vehicle",
  disabled = false,
}: {
  onScan?: (plate: string, token?: string) => void;
  onRawScan?: (raw: string) => void | Promise<void>;
  mode?: "vehicle" | "raw";
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const verifying = useRef(false);
  const generation = useRef(0);
  const resolve = useServerFn(resolveVehicleQr);

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setCamera(false);
  }, []);
  const close = useCallback(
    (next: boolean) => {
      if (!next) {
        generation.current++;
        stop();
        setBusy(false);
        verifying.current = false;
      }
      setOpen(next);
      setError(null);
    },
    [stop],
  );

  const accept = useCallback(
    async (raw: string) => {
      if (verifying.current) return;
      verifying.current = true;
      const current = generation.current;
      stop();
      setBusy(true);
      try {
        if (mode === "raw") {
          if (!onRawScan) throw new Error("A passenger-paper scan handler is required.");
          await onRawScan(raw);
          if (current === generation.current) close(false);
          return;
        }
        if (!onScan) throw new Error("A vehicle sticker scan handler is required.");
        const parsed = parseVehicleQr(raw);
        const result = await resolve({ data: parsed });
        if (current !== generation.current) return;
        onScan(result.plate, parsed.token);
        close(false);
      } catch (reason) {
        if (current === generation.current)
          setError(
            reason instanceof Error
              ? reason.message
              : "The sticker could not be verified. Check your connection.",
          );
      } finally {
        if (current === generation.current) {
          verifying.current = false;
          setBusy(false);
        }
      }
    },
    [close, mode, onRawScan, onScan, resolve, stop],
  );

  async function start() {
    setError(null);
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError(
        "Camera scanning requires HTTPS or localhost. You can still upload a sticker image or enter its number plate.",
      );
      return;
    }
    const current = generation.current;
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (current !== generation.current) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = media;
      setCamera(true);
    } catch {
      setError(
        "Camera access was denied or unavailable. Allow camera access, upload a sticker image, or enter the plate manually.",
      );
    }
  }

  useEffect(() => {
    if (!camera || !open || !video.current) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const el = video.current;
    el.srcObject = stream.current;
    void el.play().catch(() => {
      setError("The camera could not start. Try an image upload instead.");
      stop();
    });
    async function read() {
      const { default: jsQR } = await import("jsqr");
      if (cancelled || !camera) return;
      const surface = canvas.current;
      const context = surface?.getContext("2d", { willReadFrequently: true });
      if (surface && context && el.readyState >= 2 && el.videoWidth) {
        surface.width = Math.min(960, el.videoWidth);
        surface.height = Math.round((surface.width * el.videoHeight) / el.videoWidth);
        context.drawImage(el, 0, 0, surface.width, surface.height);
        const frame = context.getImageData(0, 0, surface.width, surface.height);
        const code = jsQR(frame.data, frame.width, frame.height);
        if (code) {
          void accept(code.data);
          return;
        }
      }
      if (!cancelled) timer = setTimeout(() => void read(), 200);
    }
    void read();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      el.srcObject = null;
    };
  }, [accept, camera, open, stop]);

  useEffect(
    () => () => {
      generation.current++;
      stream.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    stop();
    setError(null);
    setBusy(true);
    if (file.size > 10 * 1024 * 1024) {
      setError("Choose an image smaller than 10 MB.");
      setBusy(false);
      return;
    }
    const url = URL.createObjectURL(file);
    const current = generation.current;
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (current !== generation.current) return;
      const surface = document.createElement("canvas");
      surface.width = Math.min(1800, image.naturalWidth);
      surface.height = Math.round((surface.width * image.naturalHeight) / image.naturalWidth);
      if (surface.height > 6000 || !surface.width)
        throw new Error("Choose a smaller, clearly cropped sticker image.");
      const context = surface.getContext("2d");
      if (!context) throw new Error("Image scanning is not supported in this browser.");
      context.drawImage(image, 0, 0, surface.width, surface.height);
      const frame = context.getImageData(0, 0, surface.width, surface.height);
      const { default: jsQR } = await import("jsqr");
      if (current !== generation.current) return;
      const result = jsQR(frame.data, frame.width, frame.height);
      if (!result)
        throw new Error(
          "No readable QR code found. Use a clear, close-up photo of the whole sticker.",
        );
      await accept(result.data);
    } catch (reason) {
      if (current === generation.current)
        setError(reason instanceof Error ? reason.message : "This image could not be read.");
    } finally {
      URL.revokeObjectURL(url);
      if (current === generation.current) setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        <Button type="button" variant="secondary" disabled={disabled}>
          <ScanLine size={16} /> {mode === "raw" ? "Scan passenger paper QR" : "Scan vehicle QR"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mode === "raw" ? "Scan a long-distance passenger paper" : "Scan a CODETA vehicle"}
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {mode === "raw"
            ? "Use your rear camera or upload the QR on a recorded passenger paper."
            : "Use your rear camera or upload a sticker photo. The vehicle is checked against the register before its plate is filled in. Scanning does not submit a load or report."}
        </p>
        <div className="relative min-h-52 rounded-xl overflow-hidden bg-slate-950 grid place-items-center">
          <video
            ref={video}
            playsInline
            muted
            className={camera ? "w-full max-h-72 object-cover" : "hidden"}
          />
          {!camera && (
            <div className="text-center text-white/60 p-8">
              {busy ? (
                <Loader2 size={36} className="animate-spin mx-auto mb-3" />
              ) : (
                <ScanLine size={42} strokeWidth={1} className="mx-auto mb-3" />
              )}
              <p className="text-xs">
                {busy ? "Verifying your sticker…" : "Position the whole QR code in view"}
              </p>
            </div>
          )}
          <canvas ref={canvas} className="hidden" />
        </div>
        {error && (
          <p role="alert" className="text-xs text-destructive leading-relaxed">
            {error}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" disabled={busy} onClick={camera ? stop : start}>
            {camera ? (
              <>
                <Square size={14} /> Stop camera
              </>
            ) : (
              <>
                <Camera size={15} /> Start camera
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
          >
            <ImagePlus size={15} /> Upload image
          </Button>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          aria-label="Upload QR sticker image"
          onChange={upload}
        />
        <p className="text-[10px] text-muted-foreground">
          No camera? Close this window and enter the number plate manually. Camera permission is
          only requested when you press Start camera.
        </p>
      </DialogContent>
    </Dialog>
  );
}
