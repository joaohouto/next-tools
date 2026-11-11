"use client";

import React, { useState } from "react";
import styles from "../styles/machine.module.css";

interface EmergencyButtonProps {
  message: string | null;
  onPress: () => void;
  onSound: () => void;
}

export function EmergencyButton({
  message,
  onPress,
  onSound,
}: EmergencyButtonProps) {
  const [blinking, setBlinking] = useState(false);

  const handleClick = () => {
    setBlinking(true);
    onSound();
    onPress();
    setTimeout(() => setBlinking(false), 360);
  };

  return (
    <div className={`${styles.steelModule} p-2.5 flex flex-col items-center gap-2 shrink-0`}>
      <div className="w-full flex items-center justify-between px-1">
        <span
          style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
          className="text-[10px] font-bold tracking-widest text-[#FF3B30] uppercase"
        >
          PARADA DE EMERGÊNCIA
        </span>
        {/* LED de pulso quando pressionado */}
        <span
          className={`w-2 h-2 rounded-full border border-black transition-colors ${
            blinking || message
              ? "bg-[#FF3B30] shadow-[0_0_8px_#FF3B30]"
              : "bg-[#3A2A08]"
          }`}
        />
      </div>

      <button
        type="button"
        onClick={handleClick}
        aria-label="Botão vermelho de emergência (desconectado de fábrica)"
        className="relative w-14 h-14 rounded-full border-4 border-[#B58B3C] flex items-center justify-center active:scale-95 transition-transform focus:outline-none focus:ring-2 focus:ring-[#FF3B30] cursor-pointer"
        style={{
          background: blinking
            ? "radial-gradient(circle at 35% 30%, #FFE5E2 0%, #FF3B30 60%, #9E140B 100%)"
            : "radial-gradient(circle at 35% 30%, #FF786E 0%, #FF3B30 55%, #690C06 100%)",
          boxShadow: blinking
            ? "0 0 24px #FF3B30, inset 0 2px 4px rgba(255,255,255,0.8)"
            : "0 5px 12px rgba(0,0,0,0.8), inset 0 2px 3px rgba(255,255,255,0.45)",
        }}
      >
        <span
          style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
          className="text-[8px] font-black text-white tracking-wider drop-shadow"
        >
          ABORTAR
        </span>
      </button>

      {/* Plaqueta de latão gravada fisicamente (texto imutável) */}
      <div
        className={`${styles.brassPlaque} w-full h-[26px] px-2 flex items-center justify-center shrink-0`}
      >
        <span
          style={{ fontFamily: "var(--font-special-elite), monospace" }}
          className="text-[9px] tracking-wider uppercase truncate"
        >
          EM CASO DE PARADOXO, APERTE COM FÉ
        </span>
      </div>
    </div>
  );
}
