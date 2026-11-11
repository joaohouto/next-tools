"use client";

import React from "react";
import { motion } from "motion/react";

const POLYGONS = [
  { clip: "polygon(0% 0%, 30% 0%, 22% 32%, 0% 25%)", tx: -260, ty: -210, rot: -38 },
  { clip: "polygon(30% 0%, 62% 0%, 54% 28%, 22% 32%)", tx: -30, ty: -280, rot: 24 },
  { clip: "polygon(62% 0%, 100% 0%, 100% 28%, 54% 28%)", tx: 250, ty: -230, rot: 42 },
  { clip: "polygon(0% 25%, 22% 32%, 28% 66%, 0% 60%)", tx: -310, ty: -20, rot: -52 },
  { clip: "polygon(22% 32%, 54% 28%, 50% 56%, 28% 66%)", tx: -90, ty: -90, rot: -28 },
  { clip: "polygon(54% 28%, 100% 28%, 100% 62%, 50% 56%)", tx: 290, ty: 10, rot: 36 },
  { clip: "polygon(0% 60%, 28% 66%, 20% 100%, 0% 100%)", tx: -270, ty: 240, rot: -44 },
  { clip: "polygon(28% 66%, 50% 56%, 48% 100%, 20% 100%)", tx: -70, ty: 290, rot: 31 },
  { clip: "polygon(50% 56%, 76% 64%, 74% 100%, 48% 100%)", tx: 90, ty: 280, rot: -29 },
  { clip: "polygon(76% 64%, 100% 62%, 100% 100%, 74% 100%)", tx: 280, ty: 250, rot: 48 },
  { clip: "polygon(35% 38%, 65% 38%, 62% 65%, 38% 65%)", tx: 20, ty: -320, rot: 65 },
  { clip: "polygon(12% 12%, 40% 15%, 35% 42%, 10% 38%)", tx: -220, ty: -180, rot: -60 },
  { clip: "polygon(60% 12%, 88% 15%, 85% 42%, 58% 38%)", tx: 230, ty: -170, rot: 55 },
  { clip: "polygon(15% 65%, 42% 68%, 38% 92%, 12% 88%)", tx: -210, ty: 220, rot: 40 },
];

export function ExplosionShards({ reducedMotion }: { reducedMotion: boolean }) {
  if (reducedMotion) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 bg-[#14171A]/90 flex items-center justify-center"
      >
        <p className="text-xl font-bold text-[#FF3B30] tracking-widest uppercase">
          [DESCOMPRESSÃO EXPLOSIVA DO PAINEL]
        </p>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {/* Flash único suave (respeitando limite < 3 flashes/s) */}
      <motion.div
        initial={{ opacity: 0.75 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.65, ease: "easeOut" }}
        className="absolute inset-0 bg-[#E8DCC0]"
      />

      {POLYGONS.map((poly, idx) => (
        <motion.div
          key={idx}
          style={{
            clipPath: poly.clip,
            background:
              idx % 2 === 0
                ? "linear-gradient(135deg, #3A424A 0%, #262B30 60%, #B58B3C 100%)"
                : "linear-gradient(135deg, #262B30 0%, #14171A 70%, #8C5A2B 100%)",
          }}
          initial={{ x: 0, y: 0, rotate: 0, scale: 1, opacity: 0.95 }}
          animate={{
            x: poly.tx * 2.2,
            y: poly.ty * 2.2,
            rotate: poly.rot,
            scale: 0.45,
            opacity: 0,
          }}
          transition={{ duration: 2.6, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-8 border border-[#FFB000]/40 shadow-2xl"
        />
      ))}
    </div>
  );
}
