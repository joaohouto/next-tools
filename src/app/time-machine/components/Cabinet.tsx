"use client";

import React from "react";
import { SpeakerHigh, SpeakerSlash, Eye } from "@phosphor-icons/react";
import styles from "../styles/machine.module.css";
import { type MachinePhase } from "../machine/state";

interface CabinetProps {
  phase: MachinePhase;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  muted: boolean;
  onToggleMute: () => void;
  children: React.ReactNode;
}

function Rivet({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block w-3 h-3 rounded-full border border-[#14171A] bg-gradient-to-br from-[#E0B65C] via-[#B58B3C] to-[#593818] shadow-[inset_1px_1px_1px_rgba(255,255,255,0.6),0_1px_2px_rgba(0,0,0,0.8)] ${className ?? ""}`}
    />
  );
}

export function Cabinet({
  phase,
  reducedMotion,
  onToggleReducedMotion,
  muted,
  onToggleMute,
  children,
}: CabinetProps) {
  const shakeClass =
    !reducedMotion && phase === "CHARGING"
      ? styles.shakeCharging
      : !reducedMotion && phase === "CRITICAL"
        ? styles.shakeCritical
        : "";

  return (
    <div
      className={`${styles.cabinetFrame} ${shakeClass} w-full max-w-[1620px] mx-auto px-3 py-2.5 sm:px-5 sm:py-3.5 transition-transform`}
    >
      {/* Rebites nos 4 cantos */}
      <Rivet className="absolute top-2 left-2" />
      <Rivet className="absolute top-2 right-2" />
      <Rivet className="absolute bottom-2 left-2" />
      <Rivet className="absolute bottom-2 right-2" />

      {/* Cabeçalho do Gabinete com plaqueta vitoriana fixa e botões físicos de largura fixa */}
      <header className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#3A424A]">
        <div className="flex items-center gap-2.5">
          <div
            className={`${styles.brassPlaque} px-3 py-1 flex items-center gap-2`}
          >
            <span className="w-2 h-2 rounded-full bg-[#3A2A08]" />
            <span
              style={{ fontFamily: "var(--font-cinzel), serif" }}
              className="text-xs font-bold tracking-[0.16em] uppercase"
            >
              CRONÓGRAFO BOLSÃO MK-IV · SÉRIE 1885-1985
            </span>
            <span className="w-2 h-2 rounded-full bg-[#3A2A08]" />
          </div>
          <span
            style={{ fontFamily: "var(--font-special-elite), monospace" }}
            className="hidden xl:inline-block text-[11px] text-[#8A949E] italic"
          >
            “Patente pendente em três séculos distintos”
          </span>
        </div>

        {/* Botões de painel com rótulos gravados fixos e LEDs de estado (sem mudança de largura) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleReducedMotion}
            aria-pressed={reducedMotion}
            aria-label={
              reducedMotion
                ? "Desativar modo de efeitos reduzidos"
                : "Ativar modo de efeitos reduzidos"
            }
            className="w-[148px] h-7 flex items-center justify-between px-2.5 rounded border border-[#3A424A] bg-[#14171A] hover:border-[#B58B3C] text-[10px] text-[#E8DCC0] transition-colors focus:outline-none focus:ring-2 focus:ring-[#FFB000] cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Eye
                size={13}
                className={reducedMotion ? "text-[#4ADE80]" : "text-[#8A949E]"}
              />
              <span style={{ fontFamily: "var(--font-orbitron), sans-serif" }}>
                MODO SUAVE
              </span>
            </span>
            <span
              className={`w-2 h-2 rounded-full border border-black ${
                reducedMotion
                  ? "bg-[#4ADE80] shadow-[0_0_6px_#4ADE80]"
                  : "bg-[#3A2A08]"
              }`}
            />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={muted}
            aria-label={muted ? "Ativar som da máquina" : "Silenciar máquina"}
            className="w-[104px] h-7 flex items-center justify-between px-2.5 rounded border border-[#3A424A] bg-[#14171A] hover:border-[#B58B3C] text-[10px] text-[#E8DCC0] transition-colors focus:outline-none focus:ring-2 focus:ring-[#FFB000] cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              {muted ? (
                <SpeakerSlash size={13} className="text-[#FF3B30]" />
              ) : (
                <SpeakerHigh size={13} className="text-[#FFB000]" />
              )}
              <span style={{ fontFamily: "var(--font-orbitron), sans-serif" }}>
                ÁUDIO
              </span>
            </span>
            <span
              className={`w-2 h-2 rounded-full border border-black ${
                muted
                  ? "bg-[#FF3B30] shadow-[0_0_6px_#FF3B30]"
                  : "bg-[#4ADE80] shadow-[0_0_6px_#4ADE80]"
              }`}
            />
          </button>
        </div>
      </header>

      {children}
    </div>
  );
}
