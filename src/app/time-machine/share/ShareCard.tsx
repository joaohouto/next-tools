"use client";

import React, { useState } from "react";
import { MONTHS_PT, type PresetLocation } from "../machine/constants";
import { ENDINGS, type EndingId } from "../machine/endings";
import { type TemporalDate } from "../machine/easterEggs";

interface ShareCardProps {
  destination: TemporalDate;
  location: PresetLocation;
  endingId: EndingId;
  message: string;
  failedAtTime: string;
  onSoundClick?: () => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(" ");
  let line = "";
  let curY = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i] + " ";
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), x, curY);
      line = words[i] + " ";
      curY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, curY);
}

function drawEndingBadge(
  ctx: CanvasRenderingContext2D,
  endingId: EndingId,
  cx: number,
  cy: number,
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer brass ring
  ctx.strokeStyle = "#B58B3C";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#0F1215";
  ctx.beginPath();
  ctx.arc(0, 0, 80, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#FFB000";
  ctx.lineWidth = 2.5;

  if (endingId === "cracks") {
    ctx.strokeStyle = "#3DE0E6";
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 38);
      ctx.lineTo(Math.cos(a + 0.25) * 72, Math.sin(a + 0.25) * 72);
      ctx.stroke();
    }
  } else if (endingId === "explosion") {
    ctx.strokeStyle = "#FF3B30";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 2 === 0 ? 68 : 34;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.stroke();
  } else if (endingId === "blackhole") {
    for (let r = 16; r <= 66; r += 12) {
      ctx.strokeStyle = r % 24 === 0 ? "#3DE0E6" : "#FFB000";
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.3, Math.PI * 1.85);
      ctx.stroke();
    }
  } else if (endingId === "paradox") {
    ctx.strokeStyle = "#FF3B30";
    ctx.strokeRect(-48, -32, 64, 52);
    ctx.strokeStyle = "#3DE0E6";
    ctx.strokeRect(-16, -16, 64, 52);
  } else if (endingId === "rewind") {
    ctx.fillStyle = "#FFB000";
    ctx.beginPath();
    ctx.moveTo(-45, 0);
    ctx.lineTo(-5, -30);
    ctx.lineTo(-5, 30);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(40, -30);
    ctx.lineTo(40, 30);
    ctx.closePath();
    ctx.fill();
  } else if (endingId === "melt") {
    ctx.strokeStyle = "#FFB000";
    ctx.beginPath();
    ctx.ellipse(0, -10, 48, 32, 0.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-25, 15);
    ctx.quadraticCurveTo(-25, 62, -15, 62);
    ctx.quadraticCurveTo(-5, 62, -5, 18);
    ctx.stroke();
  } else {
    // 1955 lightning
    ctx.fillStyle = "#3DE0E6";
    ctx.beginPath();
    ctx.moveTo(10, -58);
    ctx.lineTo(-28, 4);
    ctx.lineTo(4, 4);
    ctx.lineTo(-14, 58);
    ctx.lineTo(32, -8);
    ctx.lineTo(0, -8);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export function ShareCard({
  destination,
  location,
  endingId,
  message,
  failedAtTime,
  onSoundClick,
}: ShareCardProps) {
  const [status, setStatus] = useState<"idle" | "generating" | "done">("idle");

  const monthStr = MONTHS_PT[(destination.month - 1) % 12] ?? "NOV";
  const dayStr = String(destination.day).padStart(2, "0");
  const yearStr = String(destination.year).padStart(4, "0");
  const hourStr = String(destination.hour).padStart(2, "0");
  const minStr = String(destination.minute).padStart(2, "0");
  const formattedDestDate = `${dayStr} ${monthStr} ${yearStr} (${hourStr}:${minStr})`;
  const ending = ENDINGS[endingId];

  const handleShare = async () => {
    onSoundClick?.();
    setStatus("generating");

    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 630;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context indisponível");

      // Background graphite + steel gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 1200, 630);
      bgGrad.addColorStop(0, "#262B30");
      bgGrad.addColorStop(0.5, "#14171A");
      bgGrad.addColorStop(1, "#0D0F12");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1200, 630);

      // Outer aged brass frame
      ctx.strokeStyle = "#B58B3C";
      ctx.lineWidth = 10;
      drawRoundedRect(ctx, 24, 24, 1152, 582, 18);
      ctx.stroke();

      ctx.strokeStyle = "#E0B65C";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 36, 36, 1128, 558, 12);
      ctx.stroke();

      // Corner rivets
      const corners = [
        [56, 56],
        [1144, 56],
        [56, 574],
        [1144, 574],
      ];
      for (const [rx, ry] of corners) {
        ctx.fillStyle = "#B58B3C";
        ctx.beginPath();
        ctx.arc(rx, ry, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Header bar
      ctx.fillStyle = "#FFB000";
      ctx.font = "bold 20px Orbitron, monospace";
      ctx.fillText("CHRONO-CONSOLE MK-IV // LAUDO DE INCIDENTE TEMPORAL", 72, 92);

      ctx.strokeStyle = "rgba(181, 139, 60, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(72, 112);
      ctx.lineTo(1128, 112);
      ctx.stroke();

      // Main Failure Headline
      ctx.fillStyle = "#E8DCC0";
      ctx.font = "bold 36px Orbitron, sans-serif";
      ctx.fillText(
        `VIAGEM PARA ${dayStr}/${monthStr}/${yearStr} FALHOU ÀS ${failedAtTime}`,
        72,
        172,
      );

      // Destination & Failure boxes
      ctx.fillStyle = "#0B0D0F";
      ctx.strokeStyle = "#3A424A";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 72, 206, 760, 132, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#8A949E";
      ctx.font = "18px 'Share Tech Mono', monospace";
      ctx.fillText("COORDENADAS DE DESTINO:", 96, 242);

      ctx.fillStyle = "#FFB000";
      ctx.font = "bold 26px 'Share Tech Mono', monospace";
      ctx.fillText(`${formattedDestDate} — ${location.name.toUpperCase()}`, 96, 280);

      ctx.fillStyle = "#3DE0E6";
      ctx.font = "20px 'Share Tech Mono', monospace";
      ctx.fillText(`CAUSA DO COLAPSO: ${ending.title}`, 96, 318);

      // Quote / Dry Humor Message
      ctx.fillStyle = "#181C20";
      ctx.strokeStyle = "#B58B3C";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, 72, 362, 760, 150, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#E8DCC0";
      ctx.font = "26px 'Special Elite', monospace";
      wrapText(ctx, `“${message}”`, 98, 416, 708, 38);

      // Right side stylized illustration badge
      drawEndingBadge(ctx, endingId, 985, 355);

      ctx.fillStyle = "#B58B3C";
      ctx.font = "bold 16px Orbitron, monospace";
      ctx.textAlign = "center";
      ctx.fillText("1,21 GW // 88 MPH", 985, 476);
      ctx.textAlign = "left";

      // Footer
      ctx.fillStyle = "#8A949E";
      ctx.font = "17px 'Share Tech Mono', monospace";
      ctx.fillText("PROTOCOLO DE SEGURANÇA: GARANTIA EXPIRADA ANTES DE SER FABRICADA", 72, 558);

      const blob: Blob | null = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png"),
      );
      if (!blob) throw new Error("Falha ao gerar PNG");

      const fileName = `relatorio-temporal-${yearStr}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      if (
        typeof navigator !== "undefined" &&
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `Falha Temporal — ${ending.title}`,
          text: `Viagem para ${formattedDestDate} (${location.name}) falhou: "${message}"`,
          files: [file],
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }

      setStatus("done");
      setTimeout(() => setStatus("idle"), 3000);
    } catch {
      setStatus("idle");
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      disabled={status === "generating"}
      className="px-5 py-3 rounded border-2 border-[#B58B3C] bg-[#262B30] hover:bg-[#3A424A] text-[#FFB000] font-bold tracking-wider uppercase text-xs sm:text-sm transition-colors shadow-[0_4px_12px_rgba(0,0,0,0.6)] cursor-pointer disabled:opacity-60"
      style={{ fontFamily: "var(--font-orbitron), sans-serif" }}
    >
      {status === "generating"
        ? "GERANDO LAUDO 1200×630..."
        : status === "done"
          ? "CARTÃO SALVO / COMPARTILHADO!"
          : "COMPARTILHAR RELATÓRIO DA FALHA"}
    </button>
  );
}
