"use client";

import { useEffect, useReducer, useState, useCallback, useRef } from "react";
import {
  INITIAL_STATE,
  machineReducer,
  type MachineState,
} from "../machine/state";
import { DURATIONS, EMERGENCY_QUIPS, type PresetLocation } from "../machine/constants";
import { ENDINGS, resolveEndingAlias, type EndingId } from "../machine/endings";
import { evaluateEasterEgg, type TemporalDate, type EasterEggResult } from "../machine/easterEggs";

function getNowTemporal(): TemporalDate {
  const now = new Date();
  return {
    day: now.getDate(),
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    hour: now.getHours(),
    minute: now.getMinutes(),
  };
}

function formatHourMin(d: TemporalDate): string {
  return `${String(d.hour).padStart(2, "0")}:${String(d.minute).padStart(2, "0")}`;
}

export function useMachine(reducedMotion: boolean) {
  const [state, dispatch] = useReducer(machineReducer, INITIAL_STATE);
  const [mounted, setMounted] = useState(false);
  const [presentDate, setPresentDate] = useState<TemporalDate>({
    day: 8,
    month: 11,
    year: 2026,
    hour: 12,
    minute: 0,
  });
  const [urlForcedEnding, setUrlForcedEnding] = useState<EndingId | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const criticalDisplayDateRef = useRef<TemporalDate>(INITIAL_STATE.destination);

  // Hidratação segura: só lê horário real e query string após montar no cliente
  useEffect(() => {
    setMounted(true);
    setPresentDate(getNowTemporal());

    try {
      const params = new URLSearchParams(window.location.search);
      const forced = resolveEndingAlias(params.get("final"));
      if (forced) setUrlForcedEnding(forced);
    } catch {
      // Ignora
    }

    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        setPresentDate(getNowTemporal());
      }
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const easterEgg: EasterEggResult | null = mounted
    ? evaluateEasterEgg(state.destination, presentDate)
    : null;

  const canEngage =
    state.phase === "READY" &&
    state.switches.capacitor.active &&
    state.switches.core.active &&
    !easterEgg?.blockEngage;

  // Loop de progressão das fases ARMED -> CHARGING -> CRITICAL -> FAILURE -> AFTERMATH
  useEffect(() => {
    if (
      state.phase !== "ARMED" &&
      state.phase !== "CHARGING" &&
      state.phase !== "CRITICAL"
    ) {
      return;
    }

    const interval = setInterval(() => {
      if (document.visibilityState !== "visible") return;

      if (state.phase === "CRITICAL") {
        // Embaralha datas exibidas durante CRITICAL
        criticalDisplayDateRef.current = {
          day: 1 + Math.floor(Math.random() * 28),
          month: 1 + Math.floor(Math.random() * 12),
          year: 100 + Math.floor(Math.random() * 9800),
          hour: Math.floor(Math.random() * 24),
          minute: Math.floor(Math.random() * 60),
        };
      }

      if (state.phase === "CRITICAL" && state.phaseElapsedMs + DURATIONS.TICK_MS >= DURATIONS.CRITICAL_MS) {
        const forced = easterEgg?.forcedEnding ?? urlForcedEnding;
        dispatch({
          type: "TRIGGER_FAILURE",
          forcedEnding: forced,
          failedAtTime: formatHourMin(getNowTemporal()),
        });
        return;
      }

      dispatch({
        type: "TICK",
        dtMs: DURATIONS.TICK_MS,
        forcedEnding: easterEgg?.forcedEnding ?? urlForcedEnding,
      });
    }, DURATIONS.TICK_MS);

    return () => clearInterval(interval);
  }, [state.phase, state.phaseElapsedMs, easterEgg?.forcedEnding, urlForcedEnding]);

  // Vibração tátil no mobile quando suportado e sem reducedMotion
  useEffect(() => {
    if (reducedMotion || typeof navigator === "undefined" || !("vibrate" in navigator)) {
      return;
    }
    try {
      if (state.phase === "CHARGING") {
        navigator.vibrate([40, 80, 60]);
      } else if (state.phase === "CRITICAL") {
        navigator.vibrate([120, 50, 120, 50, 160]);
      } else if (state.phase === "FAILURE") {
        navigator.vibrate(350);
      }
    } catch {
      // Ignora dispositivos que bloqueiam vibrate
    }
  }, [state.phase, reducedMotion]);

  // Transição automática de FAILURE -> AFTERMATH após a duração do efeito
  useEffect(() => {
    if (state.phase !== "FAILURE" || !state.activeEnding) return;
    const cfg = ENDINGS[state.activeEnding];
    const duration = reducedMotion ? 1100 : cfg.durationMs;
    const timer = setTimeout(() => {
      dispatch({ type: "ENTER_AFTERMATH" });
    }, duration);
    return () => clearTimeout(timer);
  }, [state.phase, state.activeEnding, reducedMotion]);

  const setDestination = useCallback((payload: Partial<TemporalDate>) => {
    setStatusBanner(null);
    dispatch({ type: "SET_DESTINATION", payload });
  }, []);

  const setLocation = useCallback((loc: PresetLocation) => {
    dispatch({ type: "SET_LOCATION", payload: loc });
  }, []);

  const toggleCover = useCallback((unit: "capacitor" | "core") => {
    dispatch({ type: "TOGGLE_COVER", unit });
  }, []);

  const toggleSwitch = useCallback((unit: "capacitor" | "core") => {
    dispatch({ type: "TOGGLE_SWITCH", unit });
  }, []);

  const pullLever = useCallback((): boolean => {
    if (state.phase !== "READY") return false;
    if (!state.switches.capacitor.active || !state.switches.core.active) {
      setStatusBanner("ATIVE AS CHAVES 'CAPACITOR' E 'NÚCLEO' ANTES DE ENGAJAR.");
      return false;
    }
    if (easterEgg?.blockEngage) {
      setStatusBanner(easterEgg.message);
      return false;
    }
    setStatusBanner(null);
    dispatch({
      type: "PULL_LEVER",
      forcedEnding: easterEgg?.forcedEnding ?? urlForcedEnding,
    });
    return true;
  }, [state.phase, state.switches, easterEgg, urlForcedEnding]);

  const pressEmergency = useCallback(() => {
    const nextMsg =
      EMERGENCY_QUIPS[state.emergencyPressCount % EMERGENCY_QUIPS.length];
    dispatch({ type: "PRESS_EMERGENCY", message: nextMsg });
  }, [state.emergencyPressCount]);

  const resetMachine = useCallback(() => {
    setStatusBanner(null);
    dispatch({ type: "RESET" });
  }, []);

  return {
    state: state as MachineState,
    mounted,
    presentDate,
    criticalDisplayDate: criticalDisplayDateRef.current,
    easterEgg,
    canEngage,
    statusBanner,
    urlForcedEnding,
    setDestination,
    setLocation,
    toggleCover,
    toggleSwitch,
    pullLever,
    pressEmergency,
    resetMachine,
  };
}
