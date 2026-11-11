"use client";

import React from "react";
import styles from "../styles/machine.module.css";
import { type MachinePhase } from "../machine/state";

interface StatusScreenProps {
  phase: MachinePhase;
  energy: number;
  dateWarning: string | null;
  statusBanner: string | null;
  emergencyMessage: string | null;
  easterEggMessage: string | null;
}

export function StatusScreen({
  phase,
  energy,
  dateWarning,
  statusBanner,
  emergencyMessage,
  easterEggMessage,
}: StatusScreenProps) {
  const phaseLabel: Record<MachinePhase, { text: string; color: string }> = {
    READY: { text: "SISTEMA PRONTO · AGUARDANDO IGNIÇÃO", color: "#4ADE80" },
    ARMED: { text: "CAPACITOR ARMADO · INICIANDO SEQÜÊNCIA", color: "#FFB000" },
    CHARGING: { text: "ENGAJANDO DOBRA TEMPORAL...", color: "#3DE0E6" },
    CRITICAL: { text: "ALERTA: ERRO TEMPORAL IMINENTE!", color: "#FF3B30" },
    FAILURE: { text: "COLAPSO CRONOLÓGICO EM CURSO", color: "#FF3B30" },
    AFTERMATH: { text: "RELATÓRIO DE PÓS-INCIDENTE", color: "#FFB000" },
  };

  const current = phaseLabel[phase];

  // Prioridade de mensagens dinâmicas no canal secundário (altura fixa, nunca causa reflow)
  let secondaryText = "TELEMETRIA NOMINAL · TODOS OS SISTEMAS ESTÁVEIS";
  let secondaryColor = "#8A949E";

  if (dateWarning) {
    secondaryText = dateWarning;
    secondaryColor = "#FFB000";
  } else if (statusBanner) {
    secondaryText = statusBanner;
    secondaryColor = "#FF3B30";
  } else if (emergencyMessage) {
    secondaryText = `BOTÃO DE EMERGÊNCIA: "${emergencyMessage}"`;
    secondaryColor = "#FF3B30";
  } else if (easterEggMessage) {
    secondaryText = `ANOMALIA TEMPORAL: ${easterEggMessage}`;
    secondaryColor = "#3DE0E6";
  } else if (phase === "CHARGING") {
    secondaryText = "FLUXO ACELERANDO · MANTENHA MÃOS DENTRO DO SÉCULO ATUAL";
    secondaryColor = "#3DE0E6";
  } else if (phase === "CRITICAL") {
    secondaryText = "INSTABILIDADE CRÍTICA · DESVIO DE LINHA DO TEMPO DETECTADO";
    secondaryColor = "#FF3B30";
  }

  const pctStr = String(Math.round(energy * 100)).padStart(3, "0");

  return (
    <div className={`${styles.steelModule} p-2 flex flex-col gap-1.5 shrink-0`}>
      {/* Cabeçalho físico gravado */}
      <div className="flex items-center justify-between px-1">
        <span
          style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
          className="text-[9px] font-bold tracking-[0.16em] text-[#E0B65C] uppercase"
        >
          MONITOR DE DIAGNÓSTICO VFD-88
        </span>
        <span
          style={{ fontFamily: "var(--font-share-tech), monospace" }}
          className="text-[9px] text-[#8A949E] tracking-widest uppercase"
        >
          CANAL CENTRAL
        </span>
      </div>

      {/* Visor Digital Físico de Altura Estritamente Fixa (h-[64px]) */}
      <div
        className={`${styles.ledScreen} h-[64px] px-3 py-2 flex flex-col justify-between overflow-hidden`}
        role="status"
        aria-live="polite"
      >
        {/* Linha 1: Estado principal da máquina + Mostrador numérico de carga */}
        <div className="flex items-center justify-between gap-2 h-[22px]">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: current.color,
                boxShadow: `0 0 8px ${current.color}`,
              }}
            />
            <span
              style={{
                fontFamily: "var(--font-orbitron), sans-serif",
                color: current.color,
                textShadow: `0 0 8px ${current.color}55`,
              }}
              className="text-xs font-bold tracking-wider uppercase truncate"
            >
              {current.text}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 bg-[#050607] px-2 py-0.5 rounded border border-[#3A2A08]">
            <span
              style={{ fontFamily: "var(--font-share-tech), monospace" }}
              className="text-[10px] text-[#8A949E]"
            >
              CARGA
            </span>
            <span className={styles.segmentWrap}>
              <span
                style={{ fontFamily: "var(--font-dseg7), monospace" }}
                className={`${styles.segmentGhost} text-xs`}
                aria-hidden="true"
              >
                888
              </span>
              <span
                style={{ fontFamily: "var(--font-dseg7), monospace" }}
                className={`${styles.segmentActive} text-xs`}
              >
                {pctStr}
              </span>
            </span>
            <span
              style={{ fontFamily: "var(--font-share-tech), monospace" }}
              className="text-[10px] text-[#FFB000]"
            >
              %
            </span>
          </div>
        </div>

        {/* Linha 2: Linha de avisos/telemetria (sempre presente, altura fixa h-[20px]) */}
        <div className="h-[20px] border-t border-[#3A2A08]/80 pt-1 flex items-center gap-1.5 overflow-hidden">
          <span
            className="text-[10px] shrink-0"
            style={{ color: secondaryColor }}
            aria-hidden="true"
          >
            ▸
          </span>
          <p
            style={{
              fontFamily: "var(--font-share-tech), monospace",
              color: secondaryColor,
            }}
            className="text-[11px] tracking-wide truncate w-full"
          >
            {secondaryText}
          </p>
        </div>
      </div>
    </div>
  );
}
