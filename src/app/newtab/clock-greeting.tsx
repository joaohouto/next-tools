"use client";

import { useEffect, useRef, useState } from "react";
import { PencilSimple } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

function getGreeting(hour: number): string {
  if (hour < 6) return "Boa madrugada";
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function formatClock(
  date: Date,
  clock24h: boolean,
  showSeconds: boolean,
): { time: string; period: string | null } {
  const hours24 = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");

  if (clock24h) {
    const hh = String(hours24).padStart(2, "0");
    return {
      time: showSeconds ? `${hh}:${minutes}:${seconds}` : `${hh}:${minutes}`,
      period: null,
    };
  }

  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 || 12;
  return {
    time: showSeconds
      ? `${hours12}:${minutes}:${seconds}`
      : `${hours12}:${minutes}`,
    period,
  };
}

function formatDatePtBr(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

interface ClockGreetingProps {
  userName: string;
  clock24h: boolean;
  showSeconds: boolean;
  showDate: boolean;
  onChangeName: (name: string) => void;
}

export function ClockGreeting({
  userName,
  clock24h,
  showSeconds,
  showDate,
  onChangeName,
}: ClockGreetingProps) {
  const [now, setNow] = useState<Date | null>(null);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(userName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!editing) setDraftName(userName);
  }, [userName, editing]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const commitName = () => {
    const cleaned = draftName.trim();
    if (cleaned) {
      onChangeName(cleaned);
    } else {
      setDraftName(userName);
    }
    setEditing(false);
  };

  const formatted = now ? formatClock(now, clock24h, showSeconds) : null;
  const dateLabel = now ? formatDatePtBr(now) : "";
  const greeting = now ? getGreeting(now.getHours()) : "Olá";

  return (
    <div className="flex flex-col items-center text-center select-none">
      {/* Relógio principal */}
      <div className="flex items-baseline justify-center gap-2 min-h-[4.5rem] sm:min-h-[6.25rem]">
        <time
          className={cn(
            "font-sans font-light tracking-tight tabular-nums leading-none text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.38)] transition-opacity duration-300",
            showSeconds ? "text-5xl sm:text-7xl" : "text-6xl sm:text-8xl",
            formatted ? "opacity-100" : "opacity-0",
          )}
        >
          {formatted?.time ?? "00:00"}
        </time>
        {formatted?.period && (
          <span className="text-lg sm:text-2xl font-normal tracking-wide text-white/80 drop-shadow-[0_2px_12px_rgba(0,0,0,0.35)]">
            {formatted.period}
          </span>
        )}
      </div>

      {/* Data */}
      {showDate && (
        <p
          className={cn(
            "mt-1 text-xs sm:text-sm font-medium tracking-wide text-white/75 capitalize drop-shadow-[0_2px_10px_rgba(0,0,0,0.4)] transition-opacity duration-300 min-h-[1.25rem]",
            now ? "opacity-100" : "opacity-0",
          )}
        >
          {dateLabel}
        </p>
      )}

      {/* Saudação + Nome editável */}
      <h1 className="mt-3 text-xl sm:text-2xl font-medium tracking-tight text-white drop-shadow-[0_2px_16px_rgba(0,0,0,0.4)] flex items-center justify-center flex-wrap gap-x-1.5">
        <span>{greeting},</span>
        {editing ? (
          <input
            ref={inputRef}
            type="text"
            value={draftName}
            maxLength={32}
            aria-label="Seu nome"
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitName();
              } else if (e.key === "Escape") {
                setDraftName(userName);
                setEditing(false);
              }
            }}
            size={Math.max(draftName.length, 4)}
            className="bg-white/15 backdrop-blur-md text-white border border-white/30 rounded-lg px-2 py-0.5 text-xl sm:text-2xl font-medium outline-none focus:border-white/60 text-center max-w-[220px]"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            title="Clique para editar seu nome"
            className="group inline-flex items-center gap-1 rounded-lg px-1.5 -mx-1 hover:bg-white/12 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
          >
            <span>{userName}</span>
            <PencilSimple
              size={14}
              className="opacity-0 group-hover:opacity-75 transition-opacity"
            />
          </button>
        )}
        <span>!</span>
      </h1>
    </div>
  );
}
