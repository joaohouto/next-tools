import { type EndingId } from "./endings";

export interface TemporalDate {
  day: number;
  month: number; // 1 to 12
  year: number;  // 1 to 9999
  hour: number;  // 0 to 23
  minute: number;// 0 to 59
}

export interface EasterEggResult {
  id: string;
  message: string;
  blockEngage?: boolean;
  forcedEnding?: EndingId;
}

interface EasterEggRule {
  id: string;
  match: (dest: TemporalDate, now: TemporalDate) => boolean;
  result: EasterEggResult;
}

const EASTER_EGG_RULES: EasterEggRule[] = [
  {
    id: "same-present",
    match: (d, now) =>
      d.year === now.year &&
      d.month === now.month &&
      d.day === now.day &&
      d.hour === now.hour &&
      d.minute === now.minute,
    result: {
      id: "same-present",
      message: "Você já está aqui. Economize plutônio.",
      blockEngage: true,
    },
  },
  {
    id: "same-day-today",
    match: (d, now) =>
      d.year === now.year && d.month === now.month && d.day === now.day,
    result: {
      id: "same-day-today",
      message: "Você já está neste dia. Tente esperar sentado.",
      blockEngage: true,
    },
  },
  {
    id: "nov-05-1955",
    match: (d) => d.day === 5 && d.month === 11 && d.year === 1955,
    result: {
      id: "nov-05-1955",
      message: "05/11/1955: Ressonância de fluxo detectada! Cuidado com a torre do relógio.",
      forcedEnding: "almost1955",
    },
  },
  {
    id: "oct-21-2015",
    match: (d) => d.day === 21 && d.month === 10 && d.year === 2015,
    result: {
      id: "oct-21-2015",
      message: "21/10/2015: O futuro onde ainda não temos skates voadores nem tênis automáticos.",
    },
  },
  {
    id: "year-3000-plus",
    match: (d) => d.year >= 3000,
    result: {
      id: "year-3000-plus",
      message: "Destino fora de alcance. A máquina recusa com educação.",
      blockEngage: true,
    },
  },
  {
    id: "year-1-to-100",
    match: (d) => d.year >= 1 && d.year <= 100,
    result: {
      id: "year-1-to-100",
      message: "Os dinossauros foram embora cedo demais para isso, e o Wi-Fi era péssimo.",
    },
  },
];

export function evaluateEasterEgg(
  dest: TemporalDate,
  now: TemporalDate,
): EasterEggResult | null {
  for (const rule of EASTER_EGG_RULES) {
    if (rule.match(dest, now)) {
      return rule.result;
    }
  }
  return null;
}
