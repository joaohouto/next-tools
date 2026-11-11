"use client";

import React from "react";
import styles from "../styles/machine.module.css";

interface ToggleSwitchProps {
  label: string;
  coverOpen: boolean;
  active: boolean;
  disabled: boolean;
  onToggleCover: () => void;
  onToggleSwitch: () => void;
}

export function ToggleSwitch({
  label,
  coverOpen,
  active,
  disabled,
  onToggleCover,
  onToggleSwitch,
}: ToggleSwitchProps) {
  return (
    <div className={`${styles.steelModule} p-2 flex flex-col items-center gap-1.5 shrink-0`}>
      <div className="flex items-center gap-1.5">
        <span
          className={`w-2.5 h-2.5 rounded-full border border-black ${
            active
              ? "bg-[#4ADE80] shadow-[0_0_8px_#4ADE80]"
              : coverOpen
                ? "bg-[#FFB000] shadow-[0_0_6px_#FFB000]"
                : "bg-[#3A2A08]"
          }`}
        />
        <span
          style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
          className="text-[10px] font-bold tracking-widest text-[#E8DCC0] uppercase"
        >
          {label}
        </span>
      </div>

      {/* Alojamento mecânico com altura estritamente fixa */}
      <div className="relative w-16 h-20 flex flex-col items-center justify-end">
        {/* Tampa de proteção articulada translúcida (gravação estática "TRAVA") */}
        <button
          type="button"
          disabled={disabled}
          onClick={onToggleCover}
          aria-expanded={coverOpen}
          aria-label={
            coverOpen
              ? `Fechar tampa de segurança da chave ${label}`
              : `Levantar tampa de segurança da chave ${label}`
          }
          className={`w-14 rounded-t-lg border-2 border-[#E0B65C] transition-all duration-200 z-20 flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-[#FFB000] cursor-pointer ${
            coverOpen
              ? "h-5 -translate-y-14 bg-[#FFB000]/30 shadow-[0_-4px_10px_rgba(255,176,0,0.25)]"
              : "h-16 translate-y-0 bg-gradient-to-b from-[#FFB000]/25 to-[#8C5A2B]/35 backdrop-blur-[1px]"
          }`}
        >
          <span
            style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
            className="text-[8px] font-bold text-[#E8DCC0] uppercase tracking-widest"
          >
            TRAVA
          </span>
        </button>

        {/* Base da chave metálica */}
        <button
          type="button"
          disabled={disabled || !coverOpen}
          onClick={onToggleSwitch}
          aria-pressed={active}
          aria-label={`Chave ${label}: ${active ? "Ligada" : "Desligada"}`}
          className="absolute bottom-0.5 w-12 h-14 rounded-lg bg-[#0d0f12] border-2 border-[#B58B3C] flex flex-col items-center justify-between p-1 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#FFB000] cursor-pointer"
        >
          <span className="text-[8px] font-mono text-[#4ADE80]">ON</span>
          <div
            className={`w-5 h-6 rounded-full border border-[#14171A] transition-transform duration-150 shadow-md ${
              active
                ? "-translate-y-1 bg-gradient-to-b from-[#E0B65C] to-[#B58B3C]"
                : "translate-y-1 bg-gradient-to-b from-[#8A949E] to-[#3A424A]"
            }`}
          />
          <span className="text-[8px] font-mono text-[#8A949E]">OFF</span>
        </button>
      </div>

      {/* Pequeno visor digital de estado da chave */}
      <div
        className={`${styles.ledScreen} w-full h-5 flex items-center justify-center`}
      >
        <span
          style={{ fontFamily: "var(--font-share-tech), monospace" }}
          className={`text-[9px] tracking-widest uppercase ${
            active
              ? "text-[#4ADE80]"
              : coverOpen
                ? "text-[#FFB000]"
                : "text-[#8A949E]"
          }`}
        >
          {active ? "ARMADO" : coverOpen ? "DESTRAVADO" : "BLOQUEADO"}
        </span>
      </div>
    </div>
  );
}
