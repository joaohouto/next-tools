"use client";

import React from "react";
import { motion } from "motion/react";

const SHARD_FRAGMENTS = [
  {
    clip: "polygon(46% 48%, 34% 26%, 48% 18%)",
    dx: -75,
    dy: 680,
    rot: -54,
    delay: 0.25,
  },
  {
    clip: "polygon(46% 48%, 48% 18%, 62% 28%)",
    dx: 55,
    dy: 710,
    rot: 46,
    delay: 0.32,
  },
  {
    clip: "polygon(46% 48%, 62% 28%, 68% 49%)",
    dx: 140,
    dy: 640,
    rot: 72,
    delay: 0.38,
  },
  {
    clip: "polygon(46% 48%, 68% 49%, 58% 68%)",
    dx: 110,
    dy: 590,
    rot: -62,
    delay: 0.44,
  },
  {
    clip: "polygon(46% 48%, 58% 68%, 39% 71%)",
    dx: -35,
    dy: 620,
    rot: 34,
    delay: 0.29,
  },
  {
    clip: "polygon(46% 48%, 39% 71%, 28% 54%)",
    dx: -130,
    dy: 660,
    rot: -68,
    delay: 0.36,
  },
  {
    clip: "polygon(74% 30%, 66% 14%, 82% 12%)",
    dx: 95,
    dy: 720,
    rot: 58,
    delay: 0.48,
  },
  {
    clip: "polygon(74% 30%, 82% 12%, 89% 32%)",
    dx: 165,
    dy: 690,
    rot: -48,
    delay: 0.52,
  },
];

// Malha vetorial densa de trincas radiais e teias concêntricas para nitidez em qualquer resolução
const PRIMARY_CRACKS = [
  "M460,480 L395,380 L310,250 L195,110 L65,20",
  "M395,380 L430,240 L445,95 L460,10",
  "M310,250 L210,210 L85,165",
  "M460,480 L550,395 L645,315 L740,300 L860,185 L980,75",
  "M550,395 L585,260 L630,115 L665,15",
  "M460,480 L595,485 L745,510 L895,545 L995,580",
  "M595,485 L680,435 L740,300",
  "M460,480 L565,595 L685,735 L825,885 L945,990",
  "M565,595 L675,625 L815,680 L965,755",
  "M460,480 L445,625 L415,785 L385,935 L365,995",
  "M445,625 L520,745 L585,910",
  "M460,480 L335,565 L205,675 L85,795 L10,885",
  "M335,565 L285,710 L215,875 L155,990",
  "M460,480 L315,465 L175,435 L45,395 L5,380",
  "M315,465 L215,525 L95,595",
  // Segundo ponto de impacto (740, 300)
  "M740,300 L715,185 L695,65 L685,5",
  "M740,300 L815,245 L915,195 L995,155",
  "M740,300 L845,335 L955,385",
  "M740,300 L785,415 L855,535",
];

const SPIDERWEB_RINGS = [
  "M428,430 L478,425 L505,458 L492,508 L452,518 L412,495 L408,455 Z",
  "M395,380 L430,345 L515,355 L550,395 L595,485 L565,595 L445,625 L335,565 L315,465 Z",
  "M310,250 L430,240 L585,260 L645,315 L680,435 L675,625 L520,745 L415,785 L285,710 L205,675 L215,525 L175,435 Z",
  "M715,245 L765,240 L792,278 L772,332 L722,338 L698,295 Z",
  "M685,195 L775,185 L835,255 L815,355 L735,385 L665,335 Z",
];

export function CrackOverlay({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {/* Flash inicial de impacto no vidro */}
      {!reducedMotion && (
        <motion.div
          initial={{ opacity: 0.75 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
          className="absolute inset-0 bg-gradient-to-br from-white via-[#3DE0E6]/40 to-transparent"
        />
      )}

      {/* Camada 1: Textura PNG de alta resolução com microfraturas, granulação de vidro temperado e refração */}
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 0.95, scale: 1 }}
        transition={{ duration: 0.16, ease: "easeOut" }}
        className="absolute inset-0 bg-center bg-cover bg-no-repeat mix-blend-screen"
        style={{
          backgroundImage: "url('/time-machine/parts/cracked-glass.png')",
        }}
      />

      {/* Camada 2: Malha vetorial chanfrada (sombra profunda + brilho especular de borda de vidro) */}
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
      >
        <defs>
          <radialGradient id="impactFrost1" cx="46%" cy="48%" r="12%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
            <stop offset="35%" stopColor="#3DE0E6" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#14171A" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="impactFrost2" cx="74%" cy="30%" r="9%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.78" />
            <stop offset="40%" stopColor="#3DE0E6" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#14171A" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Crateras esbranquiçadas de vidro pulverizado nos pontos de impacto */}
        <circle cx="460" cy="480" r="110" fill="url(#impactFrost1)" />
        <circle cx="740" cy="300" r="80" fill="url(#impactFrost2)" />

        {/* Chanfro de sombra escura das rachaduras (deslocado 2px) */}
        <g
          transform="translate(2, 2.5)"
          stroke="rgba(5, 8, 12, 0.88)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          {PRIMARY_CRACKS.map((d, i) => (
            <path key={`shadow-${i}`} d={d} />
          ))}
          {SPIDERWEB_RINGS.map((d, i) => (
            <path key={`rshadow-${i}`} d={d} strokeWidth="2" />
          ))}
        </g>

        {/* Refração interna ciano elétrico */}
        <g
          transform="translate(-1.2, -1)"
          stroke="rgba(61, 224, 230, 0.65)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          {PRIMARY_CRACKS.map((d, i) => (
            <path key={`cyan-${i}`} d={d} />
          ))}
        </g>

        {/* Aresta especular branca hiper-nítida do vidro trincado */}
        <g
          stroke="#F2FAFF"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          {PRIMARY_CRACKS.map((d, i) => (
            <motion.path
              key={`spec-${i}`}
              d={d}
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
            />
          ))}
          {SPIDERWEB_RINGS.map((d, i) => (
            <motion.path
              key={`ring-${i}`}
              d={d}
              strokeWidth="1.1"
              opacity="0.85"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: 0.08, duration: 0.32, ease: "easeOut" }}
            />
          ))}
        </g>
      </svg>

      {/* Camada 3: Cacos de vidro temperado com refração óptica que se desprendem e caem com gravidade */}
      {!reducedMotion &&
        SHARD_FRAGMENTS.map((s, idx) => (
          <motion.div
            key={idx}
            initial={{ x: 0, y: 0, rotate: 0, opacity: 0.92 }}
            animate={{ x: s.dx, y: s.dy, rotate: s.rot, opacity: 0 }}
            transition={{
              delay: s.delay,
              duration: 2.1,
              ease: [0.32, 0, 0.67, 0],
            }}
            className="absolute inset-0"
            style={{
              clipPath: s.clip,
              background:
                "linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(61,224,230,0.18) 48%, rgba(20,23,26,0.45) 100%)",
              backdropFilter: "blur(3px) brightness(1.25)",
              boxShadow: "inset 0 0 0 2px rgba(255,255,255,0.8)",
            }}
          />
        ))}
    </div>
  );
}
