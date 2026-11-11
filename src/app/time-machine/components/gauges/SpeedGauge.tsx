"use client";

import React from "react";
import styles from "../../styles/machine.module.css";

export function SpeedGauge({ energy }: { energy: number }) {
  const rawMph = Math.min(88, Math.round(energy * 94));
  const atLimit = rawMph >= 88;
  const tremor = atLimit ? Math.sin(energy * 320) * 6 : 0;
  const angle = -120 + (rawMph / 88) * 240 + tremor;

  return (
    <div className={`${styles.steelModule} p-2 flex flex-col items-center gap-1.5 shrink-0`}>
      <span
        style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
        className="text-[9px] font-bold tracking-widest text-[#E0B65C] uppercase truncate"
      >
        VELOCÍMETRO
      </span>

      <div className={`${styles.brassBezel} w-24 h-24 rounded-full p-1 flex items-center justify-center shrink-0`}>
        <svg viewBox="0 0 120 120" className="w-full h-full rounded-full bg-[#E8DCC0]">
          <circle cx="60" cy="60" r="46" fill="none" stroke="#3A2A08" strokeWidth="2" />

          {[0, 22, 44, 66, 88].map((val, idx) => {
            const deg = -120 + idx * 60;
            return (
              <g key={val} transform={`rotate(${deg} 60 60)`}>
                <line x1="60" y1="15" x2="60" y2="23" stroke="#14171A" strokeWidth="2" />
                <text
                  x="60"
                  y="32"
                  textAnchor="middle"
                  fontSize="7.5"
                  fontWeight="bold"
                  fill={val === 88 ? "#FF3B30" : "#14171A"}
                >
                  {val}
                </text>
              </g>
            );
          })}

          <text x="60" y="84" textAnchor="middle" fontSize="7.5" fontWeight="bold" fill="#3A2A08">
            MPH
          </text>

          <g transform={`rotate(${angle} 60 60)`}>
            <polygon points="58,64 62,64 60,18" fill="#14171A" />
          </g>
          <circle cx="60" cy="60" r="5" fill="#B58B3C" stroke="#14171A" strokeWidth="1.5" />
        </svg>
      </div>

      <div className={`${styles.ledScreen} w-full h-5 px-1.5 flex items-center justify-center`}>
        <span
          style={{ fontFamily: "var(--font-share-tech), monospace" }}
          className={`text-[11px] tabular-nums ${
            atLimit ? "text-[#FF3B30] font-bold" : "text-[#FFB000]"
          }`}
        >
          {String(rawMph).padStart(2, "0")} MPH
        </span>
      </div>
    </div>
  );
}
