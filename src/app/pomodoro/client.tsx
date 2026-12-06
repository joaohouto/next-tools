"use client";

import { useCallback, useEffect, useState } from "react";
import { useReward } from "react-rewards";
import { getMinutes, getSeconds } from "@/lib/time";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ArrowCounterClockwise, Pause, Play } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

const POMODORO = 25 * 60;
const SHORT_BREAK = 5 * 60;
const LONG_BREAK = 15 * 60;

const MODES = [
  { value: POMODORO, label: "Pomodoro" },
  { value: SHORT_BREAK, label: "Curto" },
  { value: LONG_BREAK, label: "Longo" },
];

const MODE_COLOR: Record<number, { stroke: string; text: string; ring: string; dot: string }> = {
  [POMODORO]:    { stroke: "#f43f5e", text: "text-rose-600 dark:text-rose-400",       ring: "ring-rose-500/20",    dot: "bg-rose-500" },
  [SHORT_BREAK]: { stroke: "#10b981", text: "text-emerald-600 dark:text-emerald-400", ring: "ring-emerald-500/20", dot: "bg-emerald-500" },
  [LONG_BREAK]:  { stroke: "#3b82f6", text: "text-blue-600 dark:text-blue-400",       ring: "ring-blue-500/20",    dot: "bg-blue-500" },
};

const CIRCUMFERENCE = 2 * Math.PI * 40;

export default function Page() {
  const [secondsLeft, setSecondsLeft] = useState(POMODORO);
  const [timer, setTimer] = useState<ReturnType<typeof setInterval> | undefined>();
  const [isRunning, setIsRunning] = useState(false);
  const [current, setCurrent] = useState(POMODORO);
  const [completedPomodoros, setCompletedPomodoros] = useState(0);
  const [pendingStep, setPendingStep] = useState<number | null>(null);

  const { reward } = useReward("rewardId", "confetti", {
    spread: 100,
    elementCount: 250,
    lifetime: 400,
    zIndex: 999,
  });

  const stopPomodoro = useCallback(() => {
    setIsRunning(false);
    setTimer((prev) => {
      if (prev) clearInterval(prev);
      return undefined;
    });
  }, []);

  const startPomodoro = useCallback(() => {
    if (typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    setIsRunning(true);
    const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    setTimer(t);
  }, []);

  const resetCurrent = useCallback(() => {
    stopPomodoro();
    setSecondsLeft(current);
  }, [current, stopPomodoro]);

  const handleCountdownFinishes = useCallback(() => {
    reward();
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification("Timer finalizado!", { body: "Volte ao Pomodoro.", dir: "ltr" });
    }
    if (current === POMODORO) {
      const nextCount = completedPomodoros + 1;
      setCompletedPomodoros(nextCount);
      const nextMode = nextCount % 4 === 0 ? LONG_BREAK : SHORT_BREAK;
      setCurrent(nextMode);
      setSecondsLeft(nextMode);
    } else {
      setCurrent(POMODORO);
      setSecondsLeft(POMODORO);
    }
  }, [completedPomodoros, current, reward]);

  const handleChangeStep = (newCurrent: number) => {
    if (current === newCurrent) return;
    if (isRunning) {
      setPendingStep(newCurrent);
      return;
    }
    applyStep(newCurrent);
  };

  const applyStep = (newCurrent: number) => {
    stopPomodoro();
    setCurrent(newCurrent);
    setSecondsLeft(newCurrent);
    setPendingStep(null);
  };

  useEffect(() => {
    if (secondsLeft === 0) {
      stopPomodoro();
      handleCountdownFinishes();
    }
  }, [secondsLeft, stopPomodoro, handleCountdownFinishes]);

  useEffect(() => () => { if (timer) clearInterval(timer); }, [timer]);

  useEffect(() => {
    document.title = `${getMinutes(secondsLeft)}:${getSeconds(secondsLeft)} - Pomodoro`;
  }, [secondsLeft]);

  // Spacebar shortcut to toggle timer (when dialog is closed and no interactive control is focused)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || pendingStep !== null) return;
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === "BUTTON" || tag === "INPUT" || tag === "TEXTAREA") return;
      e.preventDefault();
      if (isRunning) stopPomodoro();
      else startPomodoro();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isRunning, pendingStep, startPomodoro, stopPomodoro]);

  const progress = secondsLeft / current;
  const dashArray = `${progress * CIRCUMFERENCE} ${CIRCUMFERENCE}`;
  const colors = MODE_COLOR[current];
  const isDirty = secondsLeft !== current;
  const cycleProgress = completedPomodoros % 4;

  return (
    <div className="min-h-screen flex items-center justify-center p-6 pb-24">
      <div className="flex flex-col items-center gap-8 w-full max-w-xs">

        {/* Mode tabs */}
        <div role="tablist" aria-label="Modo do timer" className="flex gap-1 rounded-xl bg-muted/50 p-1 w-full">
          {MODES.map((mode) => {
            const active = current === mode.value;
            return (
              <button
                key={mode.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleChangeStep(mode.value)}
                className={cn(
                  "flex-1 rounded-lg py-1.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-background shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* Circle timer */}
        <div className={cn("relative rounded-full ring-8 transition-all duration-500", colors.ring)}>
          <svg className="w-64 h-64 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="3" className="text-muted/40" />
            <circle
              cx="50" cy="50" r="40"
              fill="none"
              stroke={colors.stroke}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={dashArray}
              className="transition-[stroke-dasharray] duration-500 ease-in-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5" role="timer">
            <span className={cn("text-4xl font-bold font-mono tabular-nums tracking-tight transition-colors", colors.text)}>
              {getMinutes(secondsLeft)}:{getSeconds(secondsLeft)}
            </span>
            <span className="text-xs text-muted-foreground uppercase tracking-widest">
              {MODES.find((m) => m.value === current)?.label}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col items-center gap-3 w-full">
          <div className="flex items-center gap-2 w-full">
            <Button size="lg" className="flex-1 h-12 text-base" onClick={isRunning ? stopPomodoro : startPomodoro}>
              {isRunning
                ? <><Pause size={18} weight="fill" /> Pausar</>
                : <><Play size={18} weight="fill" /> {isDirty ? "Continuar" : "Iniciar"}</>
              }
            </Button>
            {isDirty && (
              <Button
                size="lg"
                variant="outline"
                className="h-12 w-12 px-0 shrink-0"
                onClick={resetCurrent}
                aria-label="Reiniciar timer"
                title="Reiniciar timer"
              >
                <ArrowCounterClockwise size={18} />
              </Button>
            )}
          </div>

          {/* Cycle dots + shortcut hint */}
          <div className="flex items-center justify-between w-full px-1 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-1.5" title={`${completedPomodoros} ciclos concluídos`}>
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={cn(
                    "size-2 rounded-full transition-colors",
                    i < cycleProgress ? colors.dot : "bg-muted-foreground/25",
                  )}
                />
              ))}
              {completedPomodoros > 0 && (
                <span className="ml-1 tabular-nums">{completedPomodoros}</span>
              )}
            </div>
            <span className="hidden sm:inline">Espaço para iniciar/pausar</span>
          </div>
        </div>

        <span id="rewardId" />
      </div>

      {/* Confirmation dialog */}
      <AlertDialog open={pendingStep !== null} onOpenChange={(open) => !open && setPendingStep(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Trocar modo</AlertDialogTitle>
            <AlertDialogDescription>
              O timer está rodando. Tem certeza que quer trocar para{" "}
              <strong>{MODES.find((m) => m.value === pendingStep)?.label}</strong>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingStep(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => pendingStep !== null && applyStep(pendingStep)}>
              Trocar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
