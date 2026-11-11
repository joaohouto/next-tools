import { LIMITS, WORLD_LOCATIONS, type PresetLocation } from "./constants";
import { ENDINGS, pickRandomEnding, type EndingId } from "./endings";
import { type TemporalDate } from "./easterEggs";

export type MachinePhase =
  | "READY"
  | "ARMED"
  | "CHARGING"
  | "CRITICAL"
  | "FAILURE"
  | "AFTERMATH";

export interface SwitchUnitState {
  coverOpen: boolean;
  active: boolean;
}

export interface MachineState {
  phase: MachinePhase;
  destination: TemporalDate;
  lastDeparted: TemporalDate | null;
  dateWarning: string | null;
  location: PresetLocation;
  switches: {
    capacitor: SwitchUnitState;
    core: SwitchUnitState;
  };
  energy: number; // 0 to 1
  phaseElapsedMs: number;
  activeEnding: EndingId | null;
  lastEnding: EndingId | null;
  aftermathMessage: string;
  failedAtTime: string;
  emergencyMessage: string | null;
  emergencyPressCount: number;
}

export type MachineAction =
  | { type: "SET_DESTINATION"; payload: Partial<TemporalDate> }
  | { type: "SET_LOCATION"; payload: PresetLocation }
  | { type: "TOGGLE_COVER"; unit: "capacitor" | "core" }
  | { type: "TOGGLE_SWITCH"; unit: "capacitor" | "core" }
  | { type: "PULL_LEVER"; forcedEnding?: EndingId | null }
  | { type: "TICK"; dtMs: number; forcedEnding?: EndingId | null }
  | { type: "TRIGGER_FAILURE"; forcedEnding?: EndingId | null; failedAtTime: string }
  | { type: "ENTER_AFTERMATH" }
  | { type: "PRESS_EMERGENCY"; message: string }
  | { type: "CLEAR_WARNING" }
  | { type: "RESET" };

export function getDaysInMonth(month: number, year: number): number {
  const m = Math.max(1, Math.min(12, month));
  if (m === 2) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return isLeap ? 29 : 28;
  }
  if ([4, 6, 9, 11].includes(m)) return 30;
  return 31;
}

export function sanitizeDate(raw: TemporalDate): {
  date: TemporalDate;
  warning: string | null;
} {
  let warning: string | null = null;
  const year = Math.max(LIMITS.MIN_YEAR, Math.min(LIMITS.MAX_YEAR, Math.trunc(raw.year || 1)));
  const month = ((Math.trunc(raw.month || 1) - 1) % 12 + 12) % 12 + 1;
  const hour = ((Math.trunc(raw.hour || 0) % 24) + 24) % 24;
  const minute = ((Math.trunc(raw.minute || 0) % 60) + 60) % 60;

  const maxDay = getDaysInMonth(month, year);
  let day = Math.trunc(raw.day || 1);
  if (day > maxDay) {
    day = maxDay;
    warning = `PARÂMETRO CORRIGIDO: MÊS POSSUI APENAS ${maxDay} DIAS`;
  } else if (day < 1) {
    day = maxDay;
  }

  return {
    date: { day, month, year, hour, minute },
    warning,
  };
}

export const INITIAL_STATE: MachineState = {
  phase: "READY",
  destination: {
    day: 5,
    month: 11,
    year: 1985,
    hour: 1,
    minute: 21,
  },
  lastDeparted: null,
  dateWarning: null,
  location: WORLD_LOCATIONS[0],
  switches: {
    capacitor: { coverOpen: false, active: false },
    core: { coverOpen: false, active: false },
  },
  energy: 0,
  phaseElapsedMs: 0,
  activeEnding: null,
  lastEnding: null,
  aftermathMessage: "",
  failedAtTime: "--:--",
  emergencyMessage: null,
  emergencyPressCount: 0,
};

export function machineReducer(
  state: MachineState,
  action: MachineAction,
): MachineState {
  switch (action.type) {
    case "SET_DESTINATION": {
      if (state.phase !== "READY") return state;
      const merged: TemporalDate = { ...state.destination, ...action.payload };
      const { date, warning } = sanitizeDate(merged);
      return {
        ...state,
        destination: date,
        dateWarning: warning,
      };
    }

    case "CLEAR_WARNING":
      return { ...state, dateWarning: null };

    case "SET_LOCATION":
      if (state.phase !== "READY") return state;
      return { ...state, location: action.payload };

    case "TOGGLE_COVER": {
      if (state.phase !== "READY") return state;
      const current = state.switches[action.unit];
      const nextOpen = !current.coverOpen;
      return {
        ...state,
        switches: {
          ...state.switches,
          [action.unit]: {
            coverOpen: nextOpen,
            // Fechar a tampa desliga a chave por segurança mecânica
            active: nextOpen ? current.active : false,
          },
        },
      };
    }

    case "TOGGLE_SWITCH": {
      if (state.phase !== "READY") return state;
      const current = state.switches[action.unit];
      if (!current.coverOpen) return state;
      return {
        ...state,
        switches: {
          ...state.switches,
          [action.unit]: {
            ...current,
            active: !current.active,
          },
        },
      };
    }

    case "PULL_LEVER": {
      if (state.phase !== "READY") return state;
      if (!state.switches.capacitor.active || !state.switches.core.active) {
        return state;
      }
      return {
        ...state,
        phase: "ARMED",
        phaseElapsedMs: 0,
        energy: 0.08,
        lastDeparted: { ...state.destination },
        emergencyMessage: null,
      };
    }

    case "TICK": {
      const elapsed = state.phaseElapsedMs + action.dtMs;
      if (state.phase === "ARMED") {
        const progress = Math.min(1, elapsed / 2000);
        const energy = 0.05 + progress * 0.25; // Sobe até 0.30
        if (elapsed >= 2000) {
          return {
            ...state,
            phase: "CHARGING",
            phaseElapsedMs: 0,
            energy: 0.3,
          };
        }
        return { ...state, phaseElapsedMs: elapsed, energy };
      }

      if (state.phase === "CHARGING") {
        const progress = Math.min(1, elapsed / 6000);
        const energy = 0.3 + progress * 0.55; // 0.30 a 0.85
        if (elapsed >= 6000) {
          return {
            ...state,
            phase: "CRITICAL",
            phaseElapsedMs: 0,
            energy: 0.86,
          };
        }
        return { ...state, phaseElapsedMs: elapsed, energy };
      }

      if (state.phase === "CRITICAL") {
        const progress = Math.min(1, elapsed / 3000);
        const energy = Math.min(1, 0.85 + progress * 0.15);
        return { ...state, phaseElapsedMs: elapsed, energy };
      }

      return state;
    }

    case "TRIGGER_FAILURE": {
      let chosenId: EndingId;
      let message: string;
      if (action.forcedEnding && ENDINGS[action.forcedEnding]) {
        chosenId = action.forcedEnding;
        const msgs = ENDINGS[chosenId].messages;
        message = msgs[Math.floor(Math.random() * msgs.length)];
      } else {
        const picked = pickRandomEnding(state.lastEnding);
        chosenId = picked.id;
        message = picked.message;
      }

      return {
        ...state,
        phase: "FAILURE",
        phaseElapsedMs: 0,
        energy: 1,
        activeEnding: chosenId,
        lastEnding: chosenId,
        aftermathMessage: message,
        failedAtTime: action.failedAtTime,
      };
    }

    case "ENTER_AFTERMATH": {
      if (state.phase !== "FAILURE") return state;
      return {
        ...state,
        phase: "AFTERMATH",
        phaseElapsedMs: 0,
        energy: 0,
      };
    }

    case "PRESS_EMERGENCY": {
      return {
        ...state,
        emergencyMessage: action.message,
        emergencyPressCount: state.emergencyPressCount + 1,
      };
    }

    case "RESET": {
      return {
        ...state,
        phase: "READY",
        energy: 0,
        phaseElapsedMs: 0,
        activeEnding: null,
        emergencyMessage: null,
        switches: {
          capacitor: { coverOpen: true, active: false },
          core: { coverOpen: true, active: false },
        },
      };
    }

    default:
      return state;
  }
}
