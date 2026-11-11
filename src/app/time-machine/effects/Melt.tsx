"use client";

import React from "react";
import { motion } from "motion/react";

const DRIP_COLUMNS = Array.from({ length: 14 }, (_, i) => ({
  idx: i,
  delay: (i % 5) * 0.12,
  dropY: 520 + (i % 4) * 140,
}));

export function Melt({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden flex"
    >
      {DRIP_COLUMNS.map((col) => (
        <motion.div
          key={col.idx}
          initial={{ y: -40, scaleY: 1, opacity: 0.85 }}
          animate={
            reducedMotion
              ? { opacity: 0.85 }
              : { y: col.dropY, scaleY: 2.3, opacity: 0.95 }
          }
          transition={{
            delay: col.delay,
            duration: 3.1,
            ease: "easeIn",
          }}
          className="flex-1 h-full rounded-b-full border-x border-[#B58B3C]/40"
          style={{
            background:
              col.idx % 2 === 0
                ? "linear-gradient(180deg, #14171A 0%, #262B30 55%, #FFB000 100%)"
                : "linear-gradient(180deg, #262B30 0%, #8C5A2B 70%, #E0B65C 100%)",
          }}
        />
      ))}
    </div>
  );
}
