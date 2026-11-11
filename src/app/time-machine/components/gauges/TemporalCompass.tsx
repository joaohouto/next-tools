"use client";

import React from "react";
import styles from "../../styles/machine.module.css";

export function TemporalCompass({ energy }: { energy: number }) {
  const angle =
    energy === 0
      ? 18
      : (energy * 1440 + Math.sin(energy * 45) * 190 + Math.cos(energy * 110) * 95) % 360;

  return (
    <div className={`${styles.steelModule} p-2 flex flex-col items-center gap-1.5 shrink-0`}>
      <span
        style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
        className="text-[9px] font-bold tracking-widest text-[#E0B65C] uppercase truncate"
      >
        BÚSSOLA TEMPORAL
      </span>

      <div className={`${styles.brassBezel} w-24 h-24 rounded-full p-1 flex items-center justify-center shrink-0`}>
        <svg viewBox="0 0 120 120" className="w-full h-full rounded-full bg-[#14171A]">
          <circle cx="60" cy="60" r="46" fill="none" stroke="#B58B3C" strokeWidth="1.5" />
          <circle cx="60" cy="60" r="32" fill="none" stroke="#4F7F72" strokeWidth="1" strokeDasharray="3 3" />

          <text x="60" y="24" textAnchor="middle" fontSize="8" fill="#E0B65C" fontWeight="bold">
            PASSADO
          </text>
          <text x="60" y="102" textAnchor="middle" fontSize="8" fill="#E0B65C" fontWeight="bold">
            FUTURO
          </text>
          <text x="20" y="63" textAnchor="middle" fontSize="7" fill="#8A949E">
            ONTEM
          </text>
          <text x="100" y="63" textAnchor="middle" fontSize="7" fill="#8A949E">
            AMANHÃ
          </text>

          <g transform={`rotate(${angle} 60 60)`}>
            <polygon points="57,60 63,60 60,20" fill="#3DE0E6" />
            <polygon points="57,60 63,60 60,100" fill="#FFB000" />
          </g>
          <circle cx="60" cy="60" r="4.5" fill="#E0B65C" stroke="#14171A" strokeWidth="1.5" />
        </svg>
      </div>

      <div className={`${styles.ledScreen} w-full h-5 px-1.5 flex items-center justify-center`}>
        <span
          style={{ fontFamily: "var(--font-share-tech), monospace" }}
          className="text-[11px] text-[#3DE0E6] tabular-nums"
        >
          DERIVA: {String(Math.round(Math.abs(angle))).padStart(3, "0")}°
        </span>
      </div>
    </div>
  );
}
