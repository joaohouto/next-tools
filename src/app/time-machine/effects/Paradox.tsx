"use client";

import React from "react";
import { motion } from "motion/react";

export function Paradox({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
    >
      {/* Instância fantasma 1 (passado) */}
      <motion.div
        initial={{ x: 0, y: 0, opacity: 0 }}
        animate={
          reducedMotion
            ? { opacity: 0.45 }
            : {
                x: [-28, 32, -18, 24, 0],
                y: [-12, 14, -8, 10, 0],
                opacity: [0.2, 0.65, 0.35, 0.7, 0.5],
              }
        }
        transition={{ duration: 1.2, repeat: 2 }}
        className="w-[88vw] max-w-[1200px] h-[78vh] rounded-2xl border-4 border-[#3DE0E6] bg-[#3DE0E6]/10 backdrop-blur-[2px] flex items-center justify-center"
      >
        <span
          style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
          className="text-xl sm:text-3xl font-black tracking-[0.25em] text-[#3DE0E6] uppercase text-center px-4"
        >
          LINHA TEMPORAL ALFA // CONFLITO DE INSTÂNCIA
        </span>
      </motion.div>

      {/* Instância fantasma 2 (futuro) */}
      <motion.div
        initial={{ x: 0, y: 0, opacity: 0 }}
        animate={
          reducedMotion
            ? { opacity: 0.45 }
            : {
                x: [28, -32, 18, -24, 0],
                y: [12, -14, 8, -10, 0],
                opacity: [0.2, 0.65, 0.35, 0.7, 0.5],
              }
        }
        transition={{ duration: 1.2, repeat: 2 }}
        className="absolute w-[88vw] max-w-[1200px] h-[78vh] rounded-2xl border-4 border-[#FFB000] bg-[#FFB000]/10 flex items-center justify-center"
      >
        <span
          style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
          className="text-xl sm:text-3xl font-black tracking-[0.25em] text-[#FFB000] uppercase text-center px-4 translate-y-10"
        >
          LINHA TEMPORAL BETA // DUPLICAÇÃO DETECTADA
        </span>
      </motion.div>
    </div>
  );
}
