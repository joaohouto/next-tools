"use client";

import React, { useEffect, useRef } from "react";

interface Particle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  size: number;
  maxSize: number;
  alpha: number;
  maxAlpha: number;
  age: number;
  maxAge: number;
  rotation: number;
  spin: number;
  seed: number;
  color: string;
  tint: "amber" | "cyan" | "dark";
  kind: "spark" | "smoke";
}

function createProceduralSmokeSprite(): HTMLCanvasElement {
  const size = 192;
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const ctx = off.getContext("2d");
  if (!ctx) return off;

  // Multi-lobed billowy cloud puff
  const lobes = [
    { x: 96, y: 96, r: 78, a: 0.36 },
    { x: 72, y: 82, r: 58, a: 0.28 },
    { x: 122, y: 84, r: 54, a: 0.26 },
    { x: 84, y: 118, r: 56, a: 0.24 },
    { x: 116, y: 114, r: 52, a: 0.24 },
  ];

  for (const l of lobes) {
    const grad = ctx.createRadialGradient(l.x - 8, l.y - 8, 4, l.x, l.y, l.r);
    grad.addColorStop(0, `rgba(225, 232, 240, ${l.a})`);
    grad.addColorStop(0.45, `rgba(165, 175, 186, ${l.a * 0.65})`);
    grad.addColorStop(0.78, `rgba(110, 118, 128, ${l.a * 0.25})`);
    grad.addColorStop(1, "rgba(60, 65, 72, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  }

  return off;
}

export function ParticleCanvas({
  energy,
  active,
  burst,
  reducedMotion,
}: {
  energy: number;
  active: boolean;
  burst?: boolean;
  reducedMotion: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const energyRef = useRef(energy);
  energyRef.current = energy;

  useEffect(() => {
    if (reducedMotion || !active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const fallbackSprite = createProceduralSmokeSprite();
    const smokeImg = new Image();
    smokeImg.src = "/time-machine/parts/smoke-puff.png";
    let pngReady = false;
    smokeImg.onload = () => {
      pngReady = true;
    };

    const particles: Particle[] = [];

    const spawnSmoke = (x: number, y: number, intense = false) => {
      const startSize = intense ? 75 + Math.random() * 55 : 48 + Math.random() * 42;
      const maxAge = intense ? 150 + Math.random() * 90 : 120 + Math.random() * 70;
      const tintRoll = Math.random();
      particles.push({
        x,
        y,
        prevX: x,
        prevY: y,
        vx: (Math.random() - 0.5) * 1.1,
        vy: -(0.7 + Math.random() * 1.35),
        size: startSize,
        maxSize: startSize * (2.1 + Math.random() * 0.9),
        alpha: 0,
        maxAlpha: intense ? 0.42 + Math.random() * 0.22 : 0.24 + Math.random() * 0.18,
        age: 0,
        maxAge,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.014,
        seed: Math.random() * 100,
        color: "#C8D0D8",
        tint: tintRoll < 0.28 ? "amber" : tintRoll < 0.48 ? "cyan" : "dark",
        kind: "smoke",
      });
    };

    const spawnSpark = (x: number, y: number, speedScale = 1) => {
      const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7 + (Math.random() - 0.5) * 1.4;
      const speed = (3.5 + Math.random() * 10) * speedScale;
      particles.push({
        x,
        y,
        prevX: x,
        prevY: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1.4 + Math.random() * 2.2,
        maxSize: 3,
        alpha: 1,
        maxAlpha: 1,
        age: 0,
        maxAge: 28 + Math.random() * 28,
        rotation: 0,
        spin: 0,
        seed: Math.random() * 100,
        color: Math.random() > 0.38 ? "#FFB000" : "#3DE0E6",
        tint: "amber",
        kind: "spark",
      });
    };

    if (burst) {
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      for (let i = 0; i < 28; i++) {
        spawnSmoke(
          cx + (Math.random() - 0.5) * canvas.width * 0.5,
          cy + (Math.random() - 0.5) * canvas.height * 0.35,
          true,
        );
      }
      for (let i = 0; i < 60; i++) {
        spawnSpark(
          cx + (Math.random() - 0.5) * 260,
          cy + (Math.random() - 0.5) * 160,
          1.35,
        );
      }
    }

    let rafId = 0;
    const tick = () => {
      if (document.visibilityState === "visible") {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const e = energyRef.current;

        // Emissão contínua de fumaça volumétrica e faíscas
        if (e > 0.3 && particles.length < 110) {
          if (Math.random() < e * 0.42) {
            // Fontes de fumaça nas frestas do painel central e instrumentos
            const ventX = canvas.width * (0.22 + Math.random() * 0.56);
            const ventY = canvas.height * (0.32 + Math.random() * 0.48);
            spawnSmoke(ventX, ventY, e > 0.8);
          }
          if (e > 0.48 && Math.random() < e * 0.55) {
            const sparkX = canvas.width * (0.25 + Math.random() * 0.5);
            const sparkY = canvas.height * (0.25 + Math.random() * 0.5);
            spawnSpark(sparkX, sparkY, 0.9 + e * 0.5);
          }
        }

        // Renderiza primeiro a fumaça volumétrica (camada de fundo) e depois as faíscas brilhantes
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.age++;
          if (p.age >= p.maxAge) {
            particles.splice(i, 1);
            continue;
          }

          const lifeRatio = p.age / p.maxAge;
          p.prevX = p.x;
          p.prevY = p.y;

          if (p.kind === "smoke") {
            // Turbulência orgânica senoidal e desaceleração suave
            p.vx += Math.sin(p.age * 0.045 + p.seed) * 0.025;
            p.vx *= 0.992;
            p.x += p.vx;
            p.y += p.vy;
            p.rotation += p.spin;
            p.size = p.size + (p.maxSize - p.size) * 0.022;

            // Curva suave de fade-in (0..20%) e fade-out cúbico (20%..100%)
            if (lifeRatio < 0.18) {
              p.alpha = (lifeRatio / 0.18) * p.maxAlpha;
            } else {
              const fadeOut = 1 - (lifeRatio - 0.18) / 0.82;
              p.alpha = p.maxAlpha * Math.pow(Math.max(0, fadeOut), 1.4);
            }

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.globalAlpha = Math.max(0, p.alpha);

            // Iluminação volumétrica sutil vinda dos LEDs âmbar/ciano do painel
            if (p.tint === "amber") {
              ctx.shadowColor = "rgba(255, 176, 0, 0.35)";
              ctx.shadowBlur = 18;
            } else if (p.tint === "cyan") {
              ctx.shadowColor = "rgba(61, 224, 230, 0.3)";
              ctx.shadowBlur = 18;
            }

            const sprite = pngReady ? smokeImg : fallbackSprite;
            ctx.drawImage(sprite, -p.size / 2, -p.size / 2, p.size, p.size);
            ctx.restore();
          } else {
            // Faíscas elétricas com gravidade e rastro luminoso (motion blur)
            p.vy += 0.26;
            p.vx *= 0.985;
            p.x += p.vx;
            p.y += p.vy;
            p.alpha = 1 - lifeRatio;

            ctx.save();
            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.strokeStyle = p.color;
            ctx.lineWidth = p.size;
            ctx.lineCap = "round";
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 10;

            ctx.beginPath();
            ctx.moveTo(p.prevX - p.vx * 1.4, p.prevY - p.vy * 1.4);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();

            // Núcleo incandescente branco na ponta da fagulha
            ctx.fillStyle = "#FFFFFF";
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [active, burst, reducedMotion]);

  if (reducedMotion || !active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40"
    />
  );
}
