"use client";

import React from "react";
import { motion } from "motion/react";

export function Rewind({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 bg-[#14171A]/80 backdrop-blur-sm flex flex-col items-center justify-center gap-4 overflow-hidden"
    >
      {/* Faixas horizontais de rebobinamento de fita */}
      {!reducedMotion && (
        <motion.div
          initial={{ y: -200 }}
          animate={{ y: 200 }}
          transition={{ duration: 0.45, repeat: 6, ease: "linear" }}
          className="absolute inset-0 flex flex-col justify-around opacity-40"
        >
          <div className="h-3 bg-[#3DE0E6]/50 w-full" />
          <div className="h-2 bg-[#FFB000]/50 w-full" />
          <div className="h-4 bg-[#E8DCC0]/30 w-full" />
        </motion.div>
      )}

      <div className="px-6 py-4 rounded-xl border-2 border-[#FFB000] bg-[#090806] shadow-2xl text-center">
        <p
          style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
          className="text-2xl sm:text-4xl font-black tracking-[0.2em] text-[#FFB000]"
        >
          ◀◀ REBOBINANDO FITA CRONOLÓGICA
        </p>
        <p
          style={{ fontFamily: "var(--font-share-tech), monospace" }}
          className="text-xs sm:text-sm text-[#3DE0E6] mt-2 tracking-widest"
        >
          DESFAZENDO CAUSALIDADE... POR FAVOR NÃO EJETE O UNIVERSO
        </p>
      </div>
    </div>
  );
}
