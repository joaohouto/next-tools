"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  ArrowCounterClockwise as RotateCcw,
  ArrowsHorizontal,
  ArrowsVertical,
  Compass,
  Crosshair,
  LockSimple,
  LockSimpleOpen,
  WarningCircle,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { useDeviceOrientation } from "@/lib/use-device-orientation";

const LEVEL_TOLERANCE_DEG = 0.8;
const BAR_MAX_DEG = 15;
const DISC_MAX_DEG = 25;

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

function formatSignedDeg(val: number): string {
  const clean = Math.abs(val) < 0.05 ? 0 : val;
  const sign = clean > 0 ? "+" : clean < 0 ? "−" : "";
  return `${sign}${Math.abs(clean).toFixed(1)}°`;
}

/**
 * Indicador de eixo estilo tubo óptico Apple iOS de alta visibilidade
 */
function AxisCapsuleBar({
  label,
  axisCode,
  value,
  isAxisLevel,
}: {
  label: string;
  axisCode: "X" | "Y";
  value: number;
  isAxisLevel: boolean;
}) {
  // Posição percentual da bolha no tubo (0% = -15°, 50% = 0°, 100% = +15°)
  const pct = clamp((value / BAR_MAX_DEG) * 50 + 50, 6, 94);
  const barLeft = Math.min(50, pct);
  const barWidth = Math.abs(pct - 50);

  return (
    <div
      className={cn(
        "w-full rounded-2xl border px-4 py-3 backdrop-blur-md transition-colors duration-300 flex flex-col gap-2",
        isAxisLevel
          ? "bg-[#34C759]/[0.08] border-[#34C759]/35"
          : "bg-white/[0.04] border-white/[0.09]",
      )}
    >
      {/* Linha superior: Rótulo do eixo + Leitura grande em graus */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "w-6 h-6 rounded-lg flex items-center justify-center transition-colors",
              isAxisLevel
                ? "bg-[#34C759]/20 text-[#34C759]"
                : "bg-white/[0.07] text-zinc-300",
            )}
          >
            {axisCode === "X" ? (
              <ArrowsHorizontal size={15} weight="bold" />
            ) : (
              <ArrowsVertical size={15} weight="bold" />
            )}
          </span>
          <span className="text-xs font-semibold tracking-wider text-zinc-200 uppercase">
            {label}
          </span>
          <span className="text-[11px] text-zinc-500 font-mono">
            {axisCode}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isAxisLevel && (
            <span className="px-2 py-0.5 rounded-full bg-[#34C759]/20 text-[#34C759] text-[10px] font-semibold tracking-wider uppercase">
              0° OK
            </span>
          )}
          <span
            className={cn(
              "text-base font-mono tabular-nums font-bold tracking-tight transition-colors duration-200",
              isAxisLevel ? "text-[#34C759]" : "text-white",
            )}
          >
            {formatSignedDeg(value)}
          </span>
        </div>
      </div>

      {/* Tubo de nível ampliado com escala graduada e barra de desvio */}
      <div className="relative h-7 w-full rounded-full bg-black/75 border border-white/[0.1] overflow-hidden flex items-center px-1 shadow-inner">
        {/* Escala graduada (-10°, -5°, 0°, +5°, +10°) */}
        <div className="absolute inset-0 flex items-center justify-between px-4 pointer-events-none">
          {[-10, -5, 0, 5, 10].map((tick) => (
            <div
              key={tick}
              className={cn(
                "w-px rounded-full",
                tick === 0 ? "h-4 bg-white/45" : "h-2 bg-white/15",
              )}
            />
          ))}
        </div>

        {/* Rastro luminoso entre o centro (0°) e a posição atual da bolha */}
        <div
          className={cn(
            "absolute top-1.5 bottom-1.5 rounded-full transition-colors duration-200",
            isAxisLevel ? "bg-[#34C759]/25" : "bg-white/10",
          )}
          style={{
            left: `${barLeft}%`,
            width: `${barWidth}%`,
            transition: "left 45ms linear, width 45ms linear",
          }}
        />

        {/* Janela central de alinhamento (zona 0°) */}
        <div
          className={cn(
            "absolute left-1/2 top-0.5 bottom-0.5 w-11 -translate-x-1/2 rounded-full border transition-colors duration-200 pointer-events-none",
            isAxisLevel
              ? "border-[#34C759]/80 bg-[#34C759]/15"
              : "border-white/30 bg-white/[0.02]",
          )}
        />

        {/* Cápsula / Bolha principal de alto contraste */}
        <div
          className={cn(
            "absolute h-5 w-9 rounded-full transition-colors duration-200 flex items-center justify-center",
            isAxisLevel
              ? "bg-[#34C759] shadow-[0_0_16px_#34C759,inset_0_1px_2px_rgba(255,255,255,0.65)]"
              : "bg-white shadow-[0_2px_10px_rgba(255,255,255,0.45),inset_0_1px_2px_rgba(255,255,255,0.9)]",
          )}
          style={{
            left: `calc(${pct}% - 18px)`,
            transition: "left 45ms linear, background-color 200ms ease",
          }}
        >
          <div
            className={cn(
              "w-1.5 h-1.5 rounded-full",
              isAxisLevel ? "bg-black/60" : "bg-zinc-900/60",
            )}
          />
        </div>
      </div>
    </div>
  );
}

export function LevelDisplay() {
  const {
    orientation,
    isSupported,
    isStarted,
    hasPermission,
    needsPermissionGesture,
    error,
    requestAccess,
  } = useDeviceOrientation();

  const [isHeld, setIsHeld] = useState(false);
  const [tareOffset, setTareOffset] = useState<{ x: number; y: number } | null>(
    null,
  );

  const liveAnglesRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [heldAngles, setHeldAngles] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });
  const wasLevelRef = useRef(false);

  const active = isStarted && hasPermission && !!orientation;

  const rawX = active ? (orientation?.gamma ?? 0) : 0;
  const rawY = active ? (orientation?.beta ?? 0) : 0;

  const calibratedX = tareOffset ? rawX - tareOffset.x : rawX;
  const calibratedY = tareOffset ? rawY - tareOffset.y : rawY;

  liveAnglesRef.current = { x: calibratedX, y: calibratedY };

  const x = isHeld ? heldAngles.x : calibratedX;
  const y = isHeld ? heldAngles.y : calibratedY;

  // Modo automático: Superfície 2D quando deitado, Borda/Horizonte quando em pé (> 48°)
  const isUprightPosture = Math.abs(rawY) > 48 || Math.abs(rawX) > 48;
  const effectiveMode: "surface" | "edge" = isUprightPosture
    ? "edge"
    : "surface";

  const totalTiltSurface = Math.hypot(x, y);
  const xLevel = Math.abs(x) <= LEVEL_TOLERANCE_DEG;
  const yLevel = Math.abs(y) <= LEVEL_TOLERANCE_DEG;

  const edgeAngleRad = Math.atan2(x, y || 0.0001);
  const edgeAngleDeg = ((edgeAngleRad * 180) / Math.PI + 360) % 360;
  const nearestCardinal = Math.round(edgeAngleDeg / 90) * 90;
  const edgeDeviation = edgeAngleDeg - nearestCardinal;
  const isEdgeLevel = Math.abs(edgeDeviation) <= LEVEL_TOLERANCE_DEG;

  const isLevel =
    active &&
    (effectiveMode === "surface" ? xLevel && yLevel : isEdgeLevel);

  const displayMainDegrees =
    effectiveMode === "surface"
      ? isLevel
        ? 0
        : Math.round(totalTiltSurface)
      : isLevel
        ? 0
        : Math.round(Math.abs(edgeDeviation));

  useEffect(() => {
    if (isLevel && !wasLevelRef.current) {
      try {
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          navigator.vibrate(15);
        }
      } catch {
        // Ignora dispositivos sem suporte a vibrate
      }
    }
    wasLevelRef.current = isLevel;
  }, [isLevel]);

  const handleToggleTare = useCallback(() => {
    if (!active) return;
    try {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(10);
      }
    } catch {
      /* ignore */
    }
    if (tareOffset) {
      setTareOffset(null);
    } else {
      setTareOffset({ x: rawX, y: rawY });
    }
  }, [active, tareOffset, rawX, rawY]);

  const handleToggleHold = useCallback(() => {
    if (!active) return;
    try {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(12);
      }
    } catch {
      /* ignore */
    }
    setIsHeld((prev) => {
      if (!prev) {
        setHeldAngles(liveAnglesRef.current);
      }
      return !prev;
    });
  }, [active]);

  const maxTranslatePct = 34;
  const normOffsetX = clamp(x / DISC_MAX_DEG, -1, 1) * maxTranslatePct;
  const normOffsetY = clamp(y / DISC_MAX_DEG, -1, 1) * maxTranslatePct;

  return (
    <div
      className={cn(
        "relative w-full h-full flex flex-col items-center justify-between px-4 pt-6 pb-16 sm:pb-8 transition-colors duration-500",
        isLevel
          ? "bg-[radial-gradient(circle_at_50%_38%,rgba(52,199,89,0.22)_0%,rgba(7,8,10,1)_72%)]"
          : "bg-[radial-gradient(circle_at_50%_38%,rgba(255,255,255,0.04)_0%,rgba(7,8,10,1)_70%)]",
      )}
    >
      {/* ─── INSTRUMENTO CENTRAL + INDICADORES EMPILHADOS ─── */}
      <div className="flex-1 w-full max-w-md flex flex-col items-center justify-center gap-5 my-auto">
        <div
          onDoubleClick={handleToggleTare}
          className={cn(
            "relative w-[min(74vw,290px)] h-[min(74vw,290px)] rounded-full flex items-center justify-center overflow-hidden transition-all duration-300 shrink-0",
            isLevel
              ? "bg-[#34C759]/90 shadow-[0_0_0_2px_rgba(52,199,89,0.95),0_0_60px_rgba(52,199,89,0.45)]"
              : "bg-zinc-900/90 shadow-[0_0_0_1.5px_rgba(255,255,255,0.12),inset_0_2px_24px_rgba(0,0,0,0.85),0_20px_50px_rgba(0,0,0,0.7)]",
          )}
        >
          {effectiveMode === "surface" ? (
            /* ── VISÃO 1: BOLHA DE SUPERFÍCIE 2D (ESTILO iOS MEASURE) ── */
            <>
              <div
                className={cn(
                  "absolute w-[68%] h-[68%] rounded-full border transition-colors duration-300",
                  isLevel ? "border-white/30" : "border-white/[0.07]",
                )}
              />
              <div
                className={cn(
                  "absolute w-[36%] h-[36%] rounded-full border transition-colors duration-300",
                  isLevel ? "border-white/50" : "border-white/15",
                )}
              />

              <div
                className={cn(
                  "absolute inset-x-6 top-1/2 h-px -translate-y-1/2 transition-colors",
                  isLevel ? "bg-white/35" : "bg-white/10",
                )}
              />
              <div
                className={cn(
                  "absolute inset-y-6 left-1/2 w-px -translate-x-1/2 transition-colors",
                  isLevel ? "bg-white/35" : "bg-white/10",
                )}
              />

              <div className="absolute top-2 left-1/2 -translate-x-1/2 w-0.5 h-2.5 bg-white/30 rounded-full" />
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-0.5 h-2.5 bg-white/30 rounded-full" />
              <div className="absolute left-2 top-1/2 -translate-y-1/2 w-2.5 h-0.5 bg-white/30 rounded-full" />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 w-2.5 h-0.5 bg-white/30 rounded-full" />

              {active && (
                <div
                  className={cn(
                    "absolute w-[36%] h-[36%] rounded-full transition-colors duration-300 pointer-events-none",
                    isLevel
                      ? "bg-white/25 border border-white/60"
                      : "bg-white/[0.06] border border-white/15",
                  )}
                  style={{
                    transform: `translate(${-normOffsetX * 0.85}%, ${-normOffsetY * 0.85}%)`,
                    transition: "transform 45ms linear, background-color 250ms",
                  }}
                />
              )}

              {active && (
                <div
                  className={cn(
                    "absolute w-[36%] h-[36%] rounded-full transition-colors duration-300 pointer-events-none backdrop-blur-[2px]",
                    isLevel
                      ? "bg-white/35 border-2 border-white shadow-[0_0_30px_rgba(255,255,255,0.6)]"
                      : "bg-white/15 border border-white/40 shadow-[0_8px_24px_rgba(0,0,0,0.45),inset_0_1px_2px_rgba(255,255,255,0.4)]",
                  )}
                  style={{
                    transform: `translate(${normOffsetX * 1.85}%, ${normOffsetY * 1.85}%)`,
                    transition: "transform 45ms linear, background-color 250ms",
                  }}
                />
              )}
            </>
          ) : (
            /* ── VISÃO 2: HORIZONTE DE BORDA / PAREDE (CLINÔMETRO APPLE) ── */
            <>
              <div
                className="absolute inset-[-35%] pointer-events-none"
                style={{
                  transform: `rotate(${-edgeDeviation}deg)`,
                  transition: "transform 45ms linear",
                }}
              >
                <div
                  className={cn(
                    "w-full h-1/2 transition-colors duration-300",
                    isLevel ? "bg-black/15" : "bg-white/[0.04]",
                  )}
                />
                <div
                  className={cn(
                    "w-full h-[2px] transition-colors duration-300",
                    isLevel
                      ? "bg-white shadow-[0_0_12px_#FFFFFF]"
                      : "bg-white/70",
                  )}
                />
                <div
                  className={cn(
                    "w-full h-1/2 transition-colors duration-300",
                    isLevel ? "bg-white/15" : "bg-white/[0.11]",
                  )}
                />
              </div>

              <div className="absolute left-0 top-1/2 -translate-y-1/2 w-5 h-[2.5px] bg-white z-10" />
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-5 h-[2.5px] bg-white z-10" />
            </>
          )}

          {/* ── LEITURA PRINCIPAL DE GRAUS NO CENTRO DO DISCO ── */}
          {active && (
            <div className="relative z-20 flex flex-col items-center justify-center pointer-events-none">
              <div className="flex items-start">
                <span
                  className={cn(
                    "text-6xl sm:text-7xl font-light tracking-tighter tabular-nums leading-none transition-colors duration-200",
                    isLevel ? "text-white font-normal" : "text-white",
                  )}
                >
                  {displayMainDegrees}
                </span>
                <span className="text-3xl sm:text-4xl font-light text-white/90 -mt-1">
                  °
                </span>
              </div>

              <span
                className={cn(
                  "mt-1 text-[11px] font-semibold tracking-[0.18em] uppercase transition-colors",
                  isLevel ? "text-white" : "text-white/55",
                )}
              >
                {isLevel ? "NIVELADO" : "INCLINAÇÃO"}
              </span>
            </div>
          )}

          {/* ── OVERLAY DE PERMISSÃO iOS OU SENSOR INDISPONÍVEL ── */}
          {!active && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 text-center bg-black/75 backdrop-blur-md">
              {needsPermissionGesture && !error ? (
                <div className="flex flex-col items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#34C759]/20 border border-[#34C759]/40 flex items-center justify-center text-[#34C759]">
                    <Compass size={24} weight="duotone" />
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed max-w-[210px]">
                    Para medir a inclinação do aparelho, ative o acesso ao
                    giroscópio.
                  </p>
                  <button
                    type="button"
                    onClick={requestAccess}
                    className="mt-1 px-4 py-2 rounded-full bg-[#34C759] hover:bg-[#2db84e] active:scale-95 text-black font-semibold text-xs tracking-wide transition-all shadow-[0_0_20px_rgba(52,199,89,0.4)]"
                  >
                    Ativar Sensores
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2.5">
                  <WarningCircle size={26} className="text-zinc-400" />
                  <p className="text-xs text-zinc-300 leading-relaxed max-w-[220px]">
                    {error?.message === "HTTPS required"
                      ? "Requer conexão segura (HTTPS) para acessar os sensores."
                      : error?.message.includes("Permission")
                        ? "Permissão negada nas configurações do navegador."
                        : !isSupported
                          ? "Giroscópio não detectado neste dispositivo."
                          : "Mova o celular para iniciar a leitura…"}
                  </p>
                  {error?.message.includes("Permission") && (
                    <button
                      type="button"
                      onClick={requestAccess}
                      className="mt-1 px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-medium transition-colors"
                    >
                      Tentar novamente
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ─── INDICADORES HORIZONTAL E VERTICAL EMPILHADOS UM EM CIMA DO OUTRO ─── */}
        <div className="w-full flex flex-col gap-2.5">
          <AxisCapsuleBar
            label="Horizontal"
            axisCode="X"
            value={x}
            isAxisLevel={active && xLevel}
          />
          <AxisCapsuleBar
            label="Vertical"
            axisCode="Y"
            value={y}
            isAxisLevel={active && yLevel}
          />
        </div>
      </div>

      {/* ─── BARRA DE CONTROLES INFERIOR EM LIQUID GLASS ─── */}
      <footer className="w-full max-w-md z-20">
        <div className="liquid-glass rounded-2xl p-2 flex items-center gap-2">
          {/* Botão Zerar / Tara */}
          <button
            type="button"
            disabled={!active}
            onClick={handleToggleTare}
            className={cn(
              "flex-1 h-11 rounded-xl px-4 flex items-center justify-center gap-2 text-xs font-semibold transition-all active:scale-95 disabled:opacity-40",
              tareOffset
                ? "bg-amber-400/20 text-amber-300 border border-amber-400/40"
                : "bg-white/[0.06] hover:bg-white/[0.12] text-white",
            )}
          >
            {tareOffset ? (
              <>
                <RotateCcw size={16} weight="bold" />
                <span>Resetar 0°</span>
              </>
            ) : (
              <>
                <Crosshair size={16} weight="bold" />
                <span>Zerar 0°</span>
              </>
            )}
          </button>

          {/* Botão Travar (Hold) */}
          <button
            type="button"
            disabled={!active}
            onClick={handleToggleHold}
            className={cn(
              "flex-1 h-11 rounded-xl px-4 flex items-center justify-center gap-2 text-xs font-semibold transition-all active:scale-95 disabled:opacity-40",
              isHeld
                ? "bg-sky-400/20 text-sky-300 border border-sky-400/40"
                : "bg-white/[0.06] hover:bg-white/[0.12] text-white",
            )}
          >
            {isHeld ? (
              <>
                <LockSimple size={16} weight="fill" />
                <span>Destravar</span>
              </>
            ) : (
              <>
                <LockSimpleOpen size={16} weight="bold" />
                <span>Travar Leitura</span>
              </>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}
