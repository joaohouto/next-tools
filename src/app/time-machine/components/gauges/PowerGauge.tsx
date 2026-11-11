"use client";

import React from "react";
import styles from "../../styles/machine.module.css";

export function PowerGauge({ energy }: { energy: number }) {
  const gw = (energy * 1.21).toFixed(2);
  const jitter = energy > 0.6 ? Math.sin(energy * 140) * 4 : 0;
  const angle = -120 + energy * 240 + jitter;

  return (
    <div className={`${styles.steelModule} p-2 flex flex-col items-center gap-1.5 shrink-0`}>
      <span
        style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
        className="text-[9px] font-bold tracking-widest text-[#E0B65C] uppercase truncate"
      >
        POTÊNCIA (GW)
      </span>

      <div className={`${styles.brassBezel} w-24 h-24 rounded-full p-1 flex items-center justify-center shrink-0`}>
        <svg viewBox="0 0 120 120" className="w-full h-full rounded-full bg-[#E8DCC0]">
          <path
            d="M 92 34 A 44 44 0 0 1 96 86"
            fill="none"
            stroke="#FF3B30"
            strokeWidth="7"
            strokeLinecap="round"
            opacity="0.8"
          />
          <circle cx="60" cy="60" r="46" fill="none" stroke="#3A2A08" strokeWidth="2" />

          {[-120, -60, 0, 60, 120].map((deg, idx) => (
            <g key={deg} transform={`rotate(${deg} 60 60)`}>
              <line x1="60" y1="15" x2="60" y2="23" stroke="#14171A" strokeWidth="2" />
              <text
                x="60"
                y="32"
                textAnchor="middle"
                fontSize="7"
                fontWeight="bold"
                fill={idx === 4 ? "#FF3B30" : "#14171A"}
              >
                {(idx * 0.3).toFixed(1)}
              </text>
            </g>
          ))}

          <text x="60" y="84" textAnchor="middle" fontSize="8" fontWeight="bold" fill="#3A2A08">
            1.21 GW
          </text>

          <g transform={`rotate(${angle} 60 60)`}>
            <polygon points="58,64 62,64 60,18" fill="#FF3B30" />
          </g>
          <circle cx="60" cy="60" r="5" fill="#B58B3C" stroke="#14171A" strokeWidth="1.5" />
        </svg>
      </div>

      <div className={`${styles.ledScreen} w-full h-5 px-1.5 flex items-center justify-center`}>
        <span
          style={{ fontFamily: "var(--font-share-tech), monospace" }}
          className="text-[11px] text-[#FFB000] tabular-nums"
        >
          {gw} / 1.21 GW
        </span>
      </div>
    </div>
  );
}
