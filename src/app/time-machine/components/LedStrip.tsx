"use client";

import React from "react";
import { type MachinePhase } from "../machine/state";

interface LedStripProps {
  energy: number;
  phase: MachinePhase;
}

export function LedStrip({ energy, phase }: LedStripProps) {
  const totalLeds = 16;
  const activeCount = Math.round(energy * totalLeds);

  return (
    <div
      className="flex items-center justify-between gap-1 px-3 py-1.5 rounded-lg bg-[#090806] border border-[#3A424A]"
      aria-hidden="true"
    >
      {Array.from({ length: totalLeds }, (_, i) => {
        const isLit = i < activeCount;
        const isCritical = phase === "CRITICAL" || i >= 12;
        const isMid = i >= 7 && i < 12;

        let litClass = "bg-[#4ADE80] shadow-[0_0_8px_#4ADE80]";
        if (isCritical) {
          litClass = "bg-[#FF3B30] shadow-[0_0_10px_#FF3B30]";
        } else if (isMid) {
          litClass = "bg-[#FFB000] shadow-[0_0_8px_#FFB000]";
        }

        return (
          <span
            key={i}
            className={`h-2.5 flex-1 rounded-sm transition-all duration-100 ${
              isLit ? litClass : "bg-[#3A2A08]/45"
            }`}
          />
        );
      })}
    </div>
  );
}
