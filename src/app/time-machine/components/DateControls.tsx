"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";
import { CaretUp, CaretDown } from "@phosphor-icons/react";
import styles from "../styles/machine.module.css";
import { MONTHS_PT } from "../machine/constants";
import { type TemporalDate } from "../machine/easterEggs";

interface DateControlsProps {
  destination: TemporalDate;
  disabled: boolean;
  dateWarning: string | null;
  onChange: (partial: Partial<TemporalDate>) => void;
  onClickSound: (pitch?: number) => void;
}

function HoldButton({
  label,
  direction,
  disabled,
  onStep,
}: {
  label: string;
  direction: "up" | "down";
  disabled: boolean;
  onStep: () => void;
}) {
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const stepRef = useRef(onStep);
  stepRef.current = onStep;

  const stop = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (intervalRef.current) clearInterval(intervalRef.current);
    timerRef.current = null;
    intervalRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  const start = () => {
    if (disabled) return;
    stepRef.current();
    timerRef.current = setTimeout(() => {
      intervalRef.current = setInterval(() => {
        stepRef.current();
      }, 95);
    }, 320);
  };

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={label}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onStep();
        }
      }}
      className="w-full h-6 flex items-center justify-center rounded border border-[#3A424A] bg-[#14171A] hover:border-[#E0B65C] active:bg-[#262B30] disabled:opacity-40 text-[#FFB000] transition-colors focus:outline-none focus:ring-1 focus:ring-[#FFB000]"
    >
      {direction === "up" ? (
        <CaretUp size={12} weight="bold" />
      ) : (
        <CaretDown size={12} weight="bold" />
      )}
    </button>
  );
}

function RotaryKnob({
  label,
  angle,
  disabled,
  onDelta,
}: {
  label: string;
  angle: number;
  disabled: boolean;
  onDelta: (deltaSteps: number) => void;
}) {
  const draggingRef = useRef(false);
  const lastYRef = useRef(0);
  const accumRef = useRef(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    lastYRef.current = e.clientY;
    accumRef.current = 0;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || disabled) return;
    const dy = lastYRef.current - e.clientY;
    lastYRef.current = e.clientY;
    accumRef.current += dy;
    const stepPx = 12;
    if (Math.abs(accumRef.current) >= stepPx) {
      const steps = Math.trunc(accumRef.current / stepPx);
      accumRef.current -= steps * stepPx;
      onDelta(steps);
    }
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div className="flex flex-col items-center gap-1 shrink-0">
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={`Seletor rotativo de ${label}. Use as setas ou arraste verticalmente`}
        aria-valuenow={Math.round(angle)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === "ArrowUp" || e.key === "ArrowRight") {
            e.preventDefault();
            onDelta(1);
          } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
            e.preventDefault();
            onDelta(-1);
          }
        }}
        className={`${styles.brassBezel} w-10 h-10 rounded-full cursor-ns-resize flex items-center justify-center relative select-none touch-none focus:outline-none focus:ring-2 focus:ring-[#FFB000]`}
      >
        <div
          className="w-7 h-7 rounded-full bg-gradient-to-br from-[#3A424A] to-[#14171A] border border-[#14171A] flex items-start justify-center pt-0.5 transition-transform duration-75"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <span className="w-1 h-2.5 rounded-full bg-[#FFB000] shadow-[0_0_5px_#FFB000]" />
        </div>
      </div>
      <span
        style={{ fontFamily: "var(--font-share-tech), monospace" }}
        className="text-[9px] text-[#E8DCC0] tracking-wider uppercase"
      >
        {label}
      </span>
    </div>
  );
}

export function DateControls({
  destination,
  disabled,
  dateWarning,
  onChange,
  onClickSound,
}: DateControlsProps) {
  const [yearInput, setYearInput] = useState(String(destination.year));

  useEffect(() => {
    setYearInput(String(destination.year));
  }, [destination.year]);

  const stepField = (field: keyof TemporalDate, delta: number) => {
    onClickSound(delta > 0 ? 1.08 : 0.92);
    if (field === "year") {
      onChange({ year: Math.max(1, Math.min(9999, destination.year + delta)) });
    } else if (field === "month") {
      const m = (((destination.month - 1 + delta) % 12) + 12) % 12 + 1;
      onChange({ month: m });
    } else if (field === "day") {
      onChange({ day: destination.day + delta });
    } else if (field === "hour") {
      const h = (((destination.hour + delta) % 24) + 24) % 24;
      onChange({ hour: h });
    } else if (field === "minute") {
      const min = (((destination.minute + delta) % 60) + 60) % 60;
      onChange({ minute: min });
    }
  };

  const fields: {
    key: keyof TemporalDate;
    label: string;
    display: string;
  }[] = [
    { key: "day", label: "DIA", display: String(destination.day).padStart(2, "0") },
    { key: "month", label: "MÊS", display: MONTHS_PT[destination.month - 1] },
    { key: "year", label: "ANO", display: String(destination.year).padStart(4, "0") },
    { key: "hour", label: "HORA", display: String(destination.hour).padStart(2, "0") },
    { key: "minute", label: "MIN", display: String(destination.minute).padStart(2, "0") },
  ];

  return (
    <div className={`${styles.steelModule} p-2.5 flex flex-col gap-2 shrink-0`}>
      <div className="flex items-center justify-between">
        <span
          style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
          className="text-[10px] font-bold tracking-[0.14em] text-[#E0B65C] uppercase"
        >
          CALIBRAÇÃO DE DESTINO
        </span>

        {/* LED físico fixo de Correção Automática (nunca altera o tamanho do módulo) */}
        <div className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full border border-black transition-colors ${
              dateWarning
                ? "bg-[#FFB000] shadow-[0_0_8px_#FFB000]"
                : "bg-[#3A2A08]"
            }`}
          />
          <span
            style={{ fontFamily: "var(--font-share-tech), monospace" }}
            className="text-[9px] text-[#8A949E] uppercase tracking-wider"
          >
            TRAVA DE CALENDÁRIO
          </span>
        </div>
      </div>

      {/* Colunas de incremento/decremento com mini-visores digitais de tamanho fixo */}
      <div className="grid grid-cols-5 gap-1.5">
        {fields.map((f) => (
          <div
            key={f.key}
            tabIndex={disabled ? -1 : 0}
            aria-label={`Campo ${f.label}, valor atual ${f.display}. Use setas para cima e para baixo`}
            onKeyDown={(e) => {
              if (disabled) return;
              if (e.key === "ArrowUp") {
                e.preventDefault();
                stepField(f.key, 1);
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                stepField(f.key, -1);
              }
            }}
            className="flex flex-col items-center gap-1 p-1 rounded bg-[#14171A]/75 border border-[#3A424A] focus:outline-none focus:ring-1 focus:ring-[#FFB000]"
          >
            <span className="text-[9px] font-mono text-[#8A949E]">{f.label}</span>
            <HoldButton
              label={`Aumentar ${f.label}`}
              direction="up"
              disabled={disabled}
              onStep={() => stepField(f.key, 1)}
            />
            {/* Visor digital individual de tamanho fixo */}
            <div
              className={`${styles.ledScreen} w-full h-6 flex items-center justify-center`}
            >
              <span
                style={{ fontFamily: "var(--font-share-tech), monospace" }}
                className="text-[11px] font-bold text-[#FFB000] tabular-nums"
              >
                {f.display}
              </span>
            </div>
            <HoldButton
              label={`Diminuir ${f.label}`}
              direction="down"
              disabled={disabled}
              onStep={() => stepField(f.key, -1)}
            />
          </div>
        ))}
      </div>

      {/* Knobs rotativos + Visor de entrada direta de ano */}
      <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-[#3A424A]/60">
        <div className="flex items-center gap-3">
          <RotaryKnob
            label="MÊS"
            angle={(destination.month - 1) * 30}
            disabled={disabled}
            onDelta={(steps) => stepField("month", steps)}
          />
          <RotaryKnob
            label="ANO"
            angle={(destination.year % 36) * 10}
            disabled={disabled}
            onDelta={(steps) => stepField("year", steps * 5)}
          />
        </div>

        <div className="flex flex-col gap-1 flex-1 max-w-[165px]">
          <label
            htmlFor="tm-direct-year"
            style={{ fontFamily: "var(--font-share-tech), monospace" }}
            className="text-[9px] text-[#8A949E] uppercase tracking-wider"
          >
            INSERIR ANO (0001–9999):
          </label>
          <input
            id="tm-direct-year"
            type="number"
            min={1}
            max={9999}
            disabled={disabled}
            value={yearInput}
            onChange={(e) => {
              setYearInput(e.target.value);
              const parsed = parseInt(e.target.value, 10);
              if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 9999) {
                onClickSound(1);
                onChange({ year: parsed });
              }
            }}
            onBlur={() => {
              const parsed = parseInt(yearInput, 10);
              if (Number.isNaN(parsed)) {
                setYearInput(String(destination.year));
              } else {
                const clamped = Math.max(1, Math.min(9999, parsed));
                setYearInput(String(clamped));
                onChange({ year: clamped });
              }
            }}
            className={`${styles.ledScreen} w-full h-8 px-2.5 text-sm font-mono text-[#FFB000] focus:outline-none focus:border-[#FFB000]`}
          />
        </div>
      </div>
    </div>
  );
}
