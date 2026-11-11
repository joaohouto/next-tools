"use client";

import React, { useEffect, useState } from "react";
import styles from "../styles/machine.module.css";
import { MONTHS_PT } from "../machine/constants";
import { type TemporalDate } from "../machine/easterEggs";

interface DateDisplayProps {
  label: string;
  sublabel: string;
  date: TemporalDate | null;
  accentColor?: "amber" | "green" | "cyan";
  mounted?: boolean;
}

function SegmentCell({
  value,
  ghost,
  isAlpha = false,
  colorHex = "#FFB000",
}: {
  value: string;
  ghost: string;
  isAlpha?: boolean;
  colorHex?: string;
}) {
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 120);
    return () => clearTimeout(t);
  }, [value]);

  return (
    <div
      className={`${styles.ledScreen} px-2 py-1 flex items-center justify-center`}
    >
      <span
        className={`${styles.segmentWrap} text-base sm:text-lg xl:text-xl tracking-wider`}
        style={{
          fontFamily: isAlpha
            ? "var(--font-dseg14), monospace"
            : "var(--font-dseg7), monospace",
        }}
      >
        <span className={styles.segmentGhost} aria-hidden="true">
          {ghost}
        </span>
        <span
          className={`${styles.segmentActive} ${flash ? styles.segmentFlash : ""}`}
          style={{
            color: colorHex,
            textShadow: `0 0 8px ${colorHex}99, 0 0 18px ${colorHex}44`,
          }}
        >
          {value}
        </span>
      </span>
    </div>
  );
}

export function DateDisplay({
  label,
  sublabel,
  date,
  accentColor = "amber",
  mounted = true,
}: DateDisplayProps) {
  const colorMap = {
    amber: "#FFB000",
    green: "#4ADE80",
    cyan: "#3DE0E6",
  };
  const activeHex = colorMap[accentColor];

  const isBlank = !mounted || !date;
  const monthStr = isBlank ? "---" : (MONTHS_PT[(date.month - 1) % 12] ?? "NOV");
  const dayStr = isBlank ? "--" : String(date.day).padStart(2, "0");
  const yearStr = isBlank ? "----" : String(date.year).padStart(4, "0");
  const hourStr = isBlank ? "--" : String(date.hour).padStart(2, "0");
  const minStr = isBlank ? "--" : String(date.minute).padStart(2, "0");

  const isY2kBug =
    !isBlank && date.year === 2000 && date.month === 1 && date.day === 1;
  const isAm = isBlank ? true : date.hour < 12;

  return (
    <div className={`${styles.steelModule} p-2 flex flex-col gap-1.5 shrink-0`}>
      <div className="flex items-center justify-between px-1">
        <div className={`${styles.brassPlaque} px-2 py-0.5 text-[10px] font-bold tracking-widest uppercase`}>
          <span style={{ fontFamily: "var(--font-orbitron), sans-serif" }}>
            {label}
          </span>
        </div>
        <span
          style={{ fontFamily: "var(--font-share-tech), monospace" }}
          className="text-[9px] text-[#8A949E] tracking-widest uppercase"
        >
          {sublabel}
        </span>
      </div>

      <div
        className="flex items-center justify-between gap-1 sm:gap-1.5"
        aria-label={`${label}: ${isBlank ? "Sem registro" : `${dayStr} de ${monthStr} de ${yearStr}, ${hourStr}:${minStr}`}`}
      >
        <div className="flex flex-col items-center gap-0.5">
          <SegmentCell value={monthStr} ghost="~~~" isAlpha colorHex={activeHex} />
          <span className="text-[8px] text-[#8A949E] font-mono">MÊS</span>
        </div>

        <div className="flex flex-col items-center gap-0.5">
          <SegmentCell value={dayStr} ghost="88" colorHex={activeHex} />
          <span className="text-[8px] text-[#8A949E] font-mono">DIA</span>
        </div>

        <div className="flex flex-col items-center gap-0.5">
          <SegmentCell value={yearStr} ghost="8888" colorHex={activeHex} />
          <span className="text-[8px] text-[#8A949E] font-mono">ANO</span>
        </div>

        <div className="flex flex-col items-center justify-center gap-1 px-0.5">
          <div className="flex items-center gap-1">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                !isBlank && isAm
                  ? "bg-[#FFB000] shadow-[0_0_6px_#FFB000]"
                  : "bg-[#3A2A08]"
              }`}
            />
            <span className="text-[8px] font-mono text-[#E8DCC0]">
              {isY2kBug ? "PM" : "AM"}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                !isBlank && !isAm
                  ? "bg-[#FFB000] shadow-[0_0_6px_#FFB000]"
                  : "bg-[#3A2A08]"
              }`}
            />
            <span className="text-[8px] font-mono text-[#E8DCC0]">
              {isY2kBug ? "AM" : "PM"}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center gap-0.5">
          <SegmentCell value={hourStr} ghost="88" colorHex={activeHex} />
          <span className="text-[8px] text-[#8A949E] font-mono">HORA</span>
        </div>

        <span
          className="text-base font-bold text-[#FFB000] animate-pulse pb-3"
          aria-hidden="true"
        >
          :
        </span>

        <div className="flex flex-col items-center gap-0.5">
          <SegmentCell value={minStr} ghost="88" colorHex={activeHex} />
          <span className="text-[8px] text-[#8A949E] font-mono">MIN</span>
        </div>
      </div>
    </div>
  );
}
