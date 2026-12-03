"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { CHECKERBOARD } from "./types";

const LENS_SIZE = 168;
const HALF_LENS = LENS_SIZE / 2;
const MIN_ZOOM = 2;
const MAX_ZOOM = 8;

interface LoupeCursor {
  /** Normalized coordinates (0..1) relative to the rendered image */
  nx: number;
  ny: number;
  active: boolean;
}

interface LoupePanelProps {
  src?: string | null;
  alt: string;
  checkerboard?: boolean;
  dimmed?: boolean;
  highlightRing?: boolean;
  cursor: LoupeCursor;
  zoom: number;
  onCursorChange: (next: LoupeCursor) => void;
  onZoomChange: (delta: number) => void;
  onImageClick?: (nx: number, ny: number) => void;
  placeholder?: React.ReactNode;
  overlay?: React.ReactNode;
}

function LoupePanel({
  src,
  alt,
  checkerboard = false,
  dimmed = false,
  highlightRing = false,
  cursor,
  zoom,
  onCursorChange,
  onZoomChange,
  onImageClick,
  placeholder,
  overlay,
}: LoupePanelProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [imgBox, setImgBox] = useState({ left: 0, top: 0, width: 0, height: 0 });

  const measure = useCallback(() => {
    const frame = frameRef.current;
    const img = imgRef.current;
    if (!frame || !img) return;
    const fr = frame.getBoundingClientRect();
    const ir = img.getBoundingClientRect();
    setImgBox({
      left: ir.left - fr.left,
      top: ir.top - fr.top,
      width: ir.width,
      height: ir.height,
    });
  }, []);

  useEffect(() => {
    measure();
    if (!frameRef.current) return;
    const ro = new ResizeObserver(measure);
    ro.observe(frameRef.current);
    if (imgRef.current) ro.observe(imgRef.current);
    return () => ro.disconnect();
  }, [src, measure]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el || !src) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      onZoomChange(e.deltaY < 0 ? 0.5 : -0.5);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [src, onZoomChange]);

  const getNormalized = (e: React.MouseEvent): { nx: number; ny: number } | null => {
    const img = imgRef.current;
    if (!img || !src) return null;
    const ir = img.getBoundingClientRect();
    if (ir.width === 0 || ir.height === 0) return null;
    return {
      nx: Math.max(0, Math.min(1, (e.clientX - ir.left) / ir.width)),
      ny: Math.max(0, Math.min(1, (e.clientY - ir.top) / ir.height)),
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const pt = getNormalized(e);
    if (!pt) return;
    measure();
    onCursorChange({ ...pt, active: true });
  };

  const handleMouseLeave = () => {
    onCursorChange({ nx: 0, ny: 0, active: false });
  };

  const handleClick = (e: React.MouseEvent) => {
    if (!onImageClick) return;
    const pt = getNormalized(e);
    if (pt) onImageClick(pt.nx, pt.ny);
  };

  const showLens = cursor.active && !!src && imgBox.width > 0 && imgBox.height > 0;
  const lensCenterX = imgBox.left + cursor.nx * imgBox.width;
  const lensCenterY = imgBox.top + cursor.ny * imgBox.height;
  const bgW = imgBox.width * zoom;
  const bgH = imgBox.height * zoom;
  const bgPosX = HALF_LENS - cursor.nx * bgW;
  const bgPosY = HALF_LENS - cursor.ny * bgH;

  return (
    <div
      ref={frameRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      className={cn("relative flex-1 flex flex-col select-none", src && "cursor-crosshair")}
    >
      {/* Clipped image frame — flex-1 so both panels always share equal height */}
      <div
        className={cn(
          "flex-1 rounded-xl overflow-hidden border min-h-[220px] flex items-center justify-center bg-muted/30 relative",
          highlightRing && "ring-2 ring-blue-500",
        )}
        style={checkerboard ? CHECKERBOARD : undefined}
      >
        {src ? (
          <img
            ref={imgRef}
            src={src}
            alt={alt}
            onLoad={measure}
            draggable={false}
            className={cn(
              "w-full h-auto block transition-opacity",
              dimmed && "opacity-50",
            )}
          />
        ) : (
          placeholder ?? null
        )}
        {overlay}
      </div>

      {/* Floating loupe lens (outside overflow-hidden so edges never clip) */}
      {showLens && (
        <div
          className="pointer-events-none absolute z-30 rounded-full shadow-2xl ring-2 ring-white/95 dark:ring-white/90"
          style={{
            width: LENS_SIZE,
            height: LENS_SIZE,
            left: lensCenterX - HALF_LENS,
            top: lensCenterY - HALF_LENS,
            boxShadow: "0 12px 32px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(0,0,0,0.2)",
          }}
        >
          <div
            className="absolute inset-0 rounded-full overflow-hidden"
            style={checkerboard ? CHECKERBOARD : { backgroundColor: "hsl(var(--background))" }}
          >
            <div
              className="absolute inset-0"
              style={{
                backgroundImage: `url("${src}")`,
                backgroundSize: `${bgW}px ${bgH}px`,
                backgroundPosition: `${bgPosX}px ${bgPosY}px`,
                backgroundRepeat: "no-repeat",
              }}
            />
          </div>

          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative size-4">
              <div className="absolute top-1/2 left-0 right-0 h-px bg-blue-500/70 shadow-[0_0_2px_rgba(255,255,255,0.9)]" />
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-blue-500/70 shadow-[0_0_2px_rgba(255,255,255,0.9)]" />
            </div>
          </div>

          <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 rounded-full bg-zinc-900/90 text-white text-[10px] font-mono px-2 py-0.5 border border-white/20 shadow">
            {zoom.toFixed(zoom % 1 === 0 ? 0 : 1)}×
          </div>
        </div>
      )}
    </div>
  );
}

export function ZoomCompare({
  originalSrc,
  resultSrc,
  originalLabel = "Original",
  resultLabel,
  checkerboardOriginal = false,
  checkerboardResult = true,
  resultDimmed = false,
  originalHighlight = false,
  onOriginalClick,
  originalOverlay,
  resultHeaderExtra,
  resultPlaceholder,
}: {
  originalSrc?: string | null;
  resultSrc?: string | null;
  originalLabel?: string;
  resultLabel: string;
  checkerboardOriginal?: boolean;
  checkerboardResult?: boolean;
  resultDimmed?: boolean;
  originalHighlight?: boolean;
  onOriginalClick?: (nx: number, ny: number) => void;
  originalOverlay?: React.ReactNode;
  resultHeaderExtra?: React.ReactNode;
  resultPlaceholder?: React.ReactNode;
}) {
  const [cursor, setCursor] = useState<LoupeCursor>({ nx: 0, ny: 0, active: false });
  const [zoom, setZoom] = useState(3);

  const handleZoomChange = useCallback((delta: number) => {
    setZoom((z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round((z + delta) * 2) / 2)));
  }, []);

  return (
    <div className="grid md:grid-cols-2 gap-4 items-stretch">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {originalLabel}
        </span>
        <LoupePanel
          src={originalSrc}
          alt={originalLabel}
          checkerboard={checkerboardOriginal}
          highlightRing={originalHighlight}
          cursor={cursor}
          zoom={zoom}
          onCursorChange={setCursor}
          onZoomChange={handleZoomChange}
          onImageClick={onOriginalClick}
          overlay={originalOverlay}
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
          {resultLabel}
          {resultHeaderExtra}
        </span>
        <LoupePanel
          src={resultSrc}
          alt={resultLabel}
          checkerboard={checkerboardResult}
          dimmed={resultDimmed}
          cursor={cursor}
          zoom={zoom}
          onCursorChange={setCursor}
          onZoomChange={handleZoomChange}
          placeholder={resultPlaceholder}
        />
      </div>
    </div>
  );
}
