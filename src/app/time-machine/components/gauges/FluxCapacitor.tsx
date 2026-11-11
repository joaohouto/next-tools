"use client";

import React from "react";
import styles from "../../styles/machine.module.css";

export function FluxCapacitor({
  energy,
  reducedMotion,
}: {
  energy: number;
  reducedMotion: boolean;
}) {
  const pulseDuration = Math.max(0.18, 1.4 - energy * 1.15);
  const glowOpacity = 0.25 + energy * 0.75;

  return (
    <div className={`${styles.steelModule} p-2 flex items-center justify-between gap-3 shrink-0`}>
      <div className="flex flex-col gap-1 min-w-0 flex-1">
        <span
          style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
          className="text-[10px] font-bold tracking-widest text-[#E0B65C] uppercase"
        >
          CAPACITOR DE FLUXO
        </span>
        <span
          style={{ fontFamily: "var(--font-share-tech), monospace" }}
          className="text-[9px] text-[#8A949E]"
        >
          CÂMARA DE DISPERSÃO Y-3
        </span>

        {/* Visor digital de estado do fluxo */}
        <div className={`${styles.ledScreen} h-6 px-2 flex items-center justify-between mt-0.5`}>
          <span
            style={{ fontFamily: "var(--font-share-tech), monospace" }}
            className="text-[9px] text-[#8A949E]"
          >
            ESTADO:
          </span>
          <span
            style={{ fontFamily: "var(--font-share-tech), monospace" }}
            className={`text-[10px] font-bold tracking-wider ${
              energy > 0.85
                ? "text-[#FF3B30]"
                : energy > 0
                  ? "text-[#3DE0E6]"
                  : "text-[#4ADE80]"
            }`}
          >
            {energy > 0.85
              ? "SOBRECARGA"
              : energy > 0
                ? "EM RESSONÂNCIA"
                : "ESTÁVEL"}
          </span>
        </div>
      </div>

      <div className="relative w-16 h-16 rounded-xl bg-[#090806] border-2 border-[#B58B3C] shadow-[inset_0_4px_14px_rgba(0,0,0,0.95)] flex items-center justify-center overflow-hidden shrink-0">
        <svg viewBox="0 0 120 120" className="w-full h-full">
          <g stroke="#262B30" strokeWidth="8" strokeLinecap="round">
            <line x1="26" y1="24" x2="60" y2="62" />
            <line x1="94" y1="24" x2="60" y2="62" />
            <line x1="60" y1="100" x2="60" y2="62" />
          </g>

          <g
            stroke={energy > 0.9 ? "#FF3B30" : "#3DE0E6"}
            strokeWidth="4"
            strokeLinecap="round"
            style={{
              opacity: glowOpacity,
              filter: "drop-shadow(0 0 6px #3DE0E6)",
              animation: reducedMotion
                ? "none"
                : `pulse ${pulseDuration}s ease-in-out infinite`,
            }}
          >
            <line x1="26" y1="24" x2="60" y2="62" />
            <line x1="94" y1="24" x2="60" y2="62" />
            <line x1="60" y1="100" x2="60" y2="62" />
          </g>

          <circle cx="26" cy="24" r="7" fill="#B58B3C" stroke="#14171A" strokeWidth="2" />
          <circle cx="94" cy="24" r="7" fill="#B58B3C" stroke="#14171A" strokeWidth="2" />
          <circle cx="60" cy="100" r="7" fill="#B58B3C" stroke="#14171A" strokeWidth="2" />

          <circle
            cx="60"
            cy="62"
            r={6 + energy * 6}
            fill="#3DE0E6"
            opacity={0.4 + energy * 0.6}
          />
          <circle cx="60" cy="62" r="4" fill="#FFFFFF" />
        </svg>
      </div>
    </div>
  );
}
