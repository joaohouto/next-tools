"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";
import styles from "../styles/machine.module.css";

interface MainLeverProps {
  lockedDown: boolean;
  canEngage: boolean;
  onAttemptEngage: () => boolean;
  onLeverSound: () => void;
}

export function MainLever({
  lockedDown,
  canEngage,
  onAttemptEngage,
  onLeverSound,
}: MainLeverProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragProgress, setDragProgress] = useState(0); // 0 to 1
  const [isDragging, setIsDragging] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const holdTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (lockedDown) {
      setDragProgress(1);
    } else {
      setDragProgress(0);
    }
  }, [lockedDown]);

  const triggerEngage = useCallback(() => {
    const ok = onAttemptEngage();
    if (ok) {
      onLeverSound();
      setDragProgress(1);
    } else {
      setDragProgress(0);
    }
  }, [onAttemptEngage, onLeverSound]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lockedDown) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || lockedDown || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const relY = e.clientY - rect.top;
    const ratio = Math.max(0, Math.min(1, relY / Math.max(1, rect.height - 32)));
    setDragProgress(ratio);
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    if (dragProgress >= 0.9) {
      triggerEngage();
    } else {
      setDragProgress(0);
    }
  };

  const startHold = () => {
    if (lockedDown) return;
    if (!canEngage) {
      onAttemptEngage();
      return;
    }
    const startMs = Date.now();
    if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    holdTimerRef.current = setInterval(() => {
      const p = Math.min(1, (Date.now() - startMs) / 700);
      setHoldProgress(p);
      setDragProgress(p);
      if (p >= 1) {
        if (holdTimerRef.current) clearInterval(holdTimerRef.current);
        holdTimerRef.current = null;
        setHoldProgress(0);
        triggerEngage();
      }
    }, 30);
  };

  const stopHold = () => {
    if (holdTimerRef.current) {
      clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldProgress(0);
    if (!lockedDown) setDragProgress(0);
  };

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearInterval(holdTimerRef.current);
    };
  }, []);

  const currentPos = lockedDown ? 1 : dragProgress;

  return (
    <div className={`${styles.steelModule} p-2.5 flex flex-col items-center gap-2 shrink-0`}>
      <div className="w-full flex items-center justify-between px-1">
        <span
          style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
          className="text-[10px] font-bold tracking-[0.14em] text-[#E0B65C] uppercase"
        >
          ALAVANCA DE IGNIÇÃO
        </span>
        {/* Visor digital compacto do estado da trava */}
        <div className={`${styles.ledScreen} px-1.5 py-0.5`}>
          <span
            style={{ fontFamily: "var(--font-share-tech), monospace" }}
            className={`text-[9px] uppercase ${
              lockedDown
                ? "text-[#FF3B30]"
                : canEngage
                  ? "text-[#4ADE80]"
                  : "text-[#FFB000]"
            }`}
          >
            {lockedDown ? "ENGATADA" : canEngage ? "PRONTA" : "TRAVADA"}
          </span>
        </div>
      </div>

      {/* Trilho mecânico da alavanca */}
      <div
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="slider"
        tabIndex={0}
        aria-label="Alavanca principal ENGAGE. Arraste até 90% do curso ou segure Enter/Espaço para engajar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(currentPos * 100)}
        onKeyDown={(e) => {
          if ((e.key === " " || e.key === "Enter") && !e.repeat) {
            e.preventDefault();
            startHold();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            stopHold();
          }
        }}
        className="relative w-20 h-32 rounded-xl bg-[#0b0d0f] border-2 border-[#B58B3C] shadow-[inset_0_6px_16px_rgba(0,0,0,0.95)] flex justify-center cursor-grab active:cursor-grabbing touch-none focus:outline-none focus:ring-2 focus:ring-[#FFB000]"
      >
        <div className="w-3 h-24 my-auto rounded-full bg-[#050607] border border-[#3A424A]/60 relative">
          <div
            className="absolute left-[-16px] right-[-16px] border-t border-dashed border-[#FF3B30]/70"
            style={{ top: "90%" }}
          />
        </div>

        <div
          className={`absolute left-2 right-2 h-9 rounded-full flex items-center justify-center ${
            isDragging ? "" : "transition-all duration-200"
          }`}
          style={{
            top: `calc(${currentPos * 68}% + 5px)`,
          }}
        >
          <div
            className="w-14 h-9 rounded-full border-2 border-[#3A2A08] flex items-center justify-center shadow-[0_6px_14px_rgba(0,0,0,0.85),inset_2px_2px_4px_rgba(255,245,200,0.65)]"
            style={{
              background:
                "radial-gradient(circle at 35% 30%, #E0B65C 0%, #B58B3C 55%, #593818 100%)",
            }}
          >
            <span
              style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
              className="text-[9px] font-black tracking-widest text-[#14171A]"
            >
              ENGAGE
            </span>
          </div>
        </div>
      </div>

      {/* Botão auxiliar físico com gravação estática */}
      <button
        type="button"
        disabled={lockedDown}
        onPointerDown={startHold}
        onPointerUp={stopHold}
        onPointerLeave={stopHold}
        onPointerCancel={stopHold}
        aria-label="Segurar para engajar a máquina do tempo"
        className="relative w-full h-7 overflow-hidden rounded border border-[#B58B3C] bg-[#14171A] text-[10px] font-bold tracking-wider uppercase text-[#E0B65C] hover:bg-[#262B30] disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-[#FFB000] cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 bg-[#FFB000]/25 transition-all"
          style={{ width: `${holdProgress * 100}%` }}
        />
        <span
          style={{ fontFamily: "var(--font-share-tech), monospace" }}
          className="relative z-10"
        >
          ACIONADOR AUXILIAR (SEGURAR)
        </span>
      </button>
    </div>
  );
}
