"use client";

import React, { useEffect, useRef } from "react";
import styles from "../../styles/machine.module.css";

export function Oscilloscope({
  energy,
  reducedMotion,
}: {
  energy: number;
  reducedMotion: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const energyRef = useRef(energy);
  energyRef.current = energy;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let phase = 0;
    let rafId = 0;

    const draw = () => {
      if (document.visibilityState === "visible") {
        const w = canvas.width;
        const h = canvas.height;
        const e = energyRef.current;

        ctx.fillStyle = "rgba(9, 10, 12, 0.38)";
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = "rgba(79, 127, 114, 0.22)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.moveTo(w / 2, 0);
        ctx.lineTo(w / 2, h);
        ctx.stroke();

        ctx.strokeStyle = e > 0.85 ? "#FF3B30" : "#3DE0E6";
        ctx.lineWidth = 2;
        ctx.shadowColor = e > 0.85 ? "#FF3B30" : "#3DE0E6";
        ctx.shadowBlur = 8;
        ctx.beginPath();

        const freq = 0.04 + e * 0.14;
        const amp = 10 + e * 24;
        for (let x = 0; x < w; x += 2) {
          const chaos = e > 0.35 ? Math.sin(x * 0.23 - phase * 2.7) * (e * 11) : 0;
          const y = h / 2 + Math.sin(x * freq + phase) * amp + chaos;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.shadowBlur = 0;

        if (!reducedMotion) {
          phase += 0.08 + e * 0.42;
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  return (
    <div className={`${styles.steelModule} p-2 flex flex-col items-center gap-1.5 shrink-0`}>
      <span
        style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
        className="text-[9px] font-bold tracking-widest text-[#E0B65C] uppercase truncate"
      >
        OSCILOSCÓPIO
      </span>

      <div className={`${styles.ledScreen} w-24 h-24 overflow-hidden flex items-center justify-center shrink-0`}>
        <canvas
          ref={canvasRef}
          width={160}
          height={96}
          className="w-full h-full"
          aria-label="Osciloscópio de onda espaço-temporal"
        />
      </div>

      <div className={`${styles.ledScreen} w-full h-5 px-1.5 flex items-center justify-center`}>
        <span
          style={{ fontFamily: "var(--font-share-tech), monospace" }}
          className="text-[11px] text-[#3DE0E6] tabular-nums"
        >
          {(42.8 + energy * 188.4).toFixed(1)} MHz
        </span>
      </div>
    </div>
  );
}
