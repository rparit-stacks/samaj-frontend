import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

export interface LightboxImage {
  url: string;
  alt?: string;
}

interface ImageLightboxProps {
  images: LightboxImage[];
  startIndex?: number;
  open: boolean;
  onClose: () => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 5;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * Full-screen image viewer with zoom (buttons, wheel, double-tap, pinch), pan when zoomed,
 * next/previous (arrows, swipe, keyboard) and close on Esc / backdrop / X.
 */
export function ImageLightbox({ images, startIndex = 0, open, onClose }: ImageLightboxProps) {
  const [index, setIndex] = useState(startIndex);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    pinchDist: number;
    pinchScale: number;
    moved: boolean;
  }>({ startX: 0, startY: 0, originX: 0, originY: 0, pinchDist: 0, pinchScale: 1, moved: false });
  const lastTap = useRef(0);
  const count = images.length;

  const reset = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (open) {
      setIndex(clamp(startIndex, 0, Math.max(0, count - 1)));
      reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, startIndex]);

  const go = useCallback(
    (delta: number) => {
      if (count < 2) return;
      setIndex((i) => (i + delta + count) % count);
      reset();
    },
    [count, reset],
  );

  const zoomTo = useCallback((next: number) => {
    const s = clamp(next, MIN_SCALE, MAX_SCALE);
    setScale(s);
    if (s === 1) setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "+" || e.key === "=") setScale((s) => clamp(s + 0.5, MIN_SCALE, MAX_SCALE));
      else if (e.key === "-") zoomTo(scale - 0.5);
      else if (e.key === "0") reset();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, go, onClose, reset, scale, zoomTo]);

  if (!open || count === 0) return null;
  const current = images[clamp(index, 0, count - 1)];

  const onWheel = (e: React.WheelEvent) => {
    zoomTo(scale + (e.deltaY < 0 ? 0.25 : -0.25));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    g.startX = e.clientX;
    g.startY = e.clientY;
    g.originX = offset.x;
    g.originY = offset.y;
    g.moved = false;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      g.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      g.pinchScale = scale;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (g.pinchDist > 0) zoomTo((g.pinchScale * dist) / g.pinchDist);
      g.moved = true;
      return;
    }
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) g.moved = true;
    if (scale > 1) {
      setOffset({ x: g.originX + dx, y: g.originY + dy });
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const had = pointers.current.delete(e.pointerId);
    if (!had) return;
    const g = gesture.current;
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (pointers.current.size > 0) {
      g.startX = e.clientX;
      g.startY = e.clientY;
      return;
    }
    if (scale <= 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      go(dx < 0 ? 1 : -1);
      return;
    }
    if (!g.moved) {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        zoomTo(scale > 1 ? 1 : 2.5);
        lastTap.current = 0;
      } else {
        lastTap.current = now;
      }
    }
  };

  const btn =
    "h-10 w-10 inline-flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40";

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-black/95"
      role="dialog"
      aria-modal="true"
      aria-label="Image viewer"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex items-center justify-between p-3 text-white">
        <span className="text-sm" aria-live="polite">
          {index + 1} / {count}
        </span>
        <div className="flex items-center gap-2">
          <button type="button" className={btn} aria-label="Zoom out" onClick={() => zoomTo(scale - 0.5)} disabled={scale <= MIN_SCALE}>
            <ZoomOut className="h-5 w-5" />
          </button>
          <button type="button" className={btn} aria-label="Reset zoom" onClick={reset} disabled={scale === 1}>
            <RotateCcw className="h-5 w-5" />
          </button>
          <button type="button" className={btn} aria-label="Zoom in" onClick={() => zoomTo(scale + 0.5)} disabled={scale >= MAX_SCALE}>
            <ZoomIn className="h-5 w-5" />
          </button>
          <button type="button" className={btn} aria-label="Close" onClick={onClose}>
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div
        className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden select-none"
        style={{ touchAction: "none" }}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <img
          src={current.url}
          alt={current.alt ?? `Image ${index + 1} of ${count}`}
          draggable={false}
          className="max-h-full max-w-full object-contain"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transition: pointers.current.size ? "none" : "transform 0.15s ease-out",
            cursor: scale > 1 ? "grab" : "zoom-in",
          }}
        />
        {count > 1 && (
          <>
            <button
              type="button"
              className={`${btn} absolute left-3 top-1/2 -translate-y-1/2`}
              aria-label="Previous image"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => go(-1)}
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              className={`${btn} absolute right-3 top-1/2 -translate-y-1/2`}
              aria-label="Next image"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => go(1)}
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

export default ImageLightbox;
