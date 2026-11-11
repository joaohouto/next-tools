"use client";

import React from "react";
import { motion } from "motion/react";

export function BlackHole({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
    >
      {/* Vinheta gravitacional escurecendo as bordas */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.94 }}
        transition={{ duration: 2.8 }}
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at center, #000000 0%, #050709 45%, #14171A 100%)",
        }}
      />

      {/* Anéis de acreção */}
      <motion.div
        initial={{ scale: 2.4, rotate: 0, opacity: 0.9 }}
        animate={
          reducedMotion
            ? { scale: 0.5, opacity: 0.8 }
            : { scale: 0.04, rotate: 540, opacity: 0 }
        }
        transition={{ duration: 3.3, ease: "easeInOut" }}
        className="w-[520px] h-[520px] rounded-full border-4 border-dashed border-[#3DE0E6] shadow-[0_0_80px_#3DE0E6,inset_0_0_60px_#FFB000]"
      />

      <div className="relative z-10 w-16 h-16 rounded-full bg-black border-2 border-[#FFB000]/70 shadow-[0_0_50px_#FFB000]" />
    </div>
  );
}
