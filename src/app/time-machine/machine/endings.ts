export type EndingId =
  | "cracks"
  | "explosion"
  | "blackhole"
  | "paradox"
  | "rewind"
  | "melt"
  | "almost1955";

export interface EndingConfig {
  id: EndingId;
  title: string;
  durationMs: number;
  messages: [string, string, string];
  secretOnly?: boolean;
}

export const ENDINGS: Record<EndingId, EndingConfig> = {
  cracks: {
    id: "cracks",
    title: "COLAPSO DO VIDRO CRONOLÓGICO",
    durationMs: 3600,
    messages: [
      "Você chegou ao destino, mas só a sua dignidade ficou pelo caminho.",
      "O para-brisa espaço-temporal não tinha seguro contra granizo de quarta dimensão.",
      "Garantia da tela invalidada no século retrasado.",
    ],
  },
  explosion: {
    id: "explosion",
    title: "DESCOMPRESSÃO RÁPIDA NÃO PLANEJADA",
    durationMs: 3600,
    messages: [
      "Viagem cancelada por excesso de ambição e falta de um fusível de R$ 2,50.",
      "1,21 Gigawatts aplicados diretamente na conta de luz do condomínio.",
      "Boa notícia: duas peças viajaram no tempo. Má notícia: o resto ficou aqui.",
    ],
  },
  blackhole: {
    id: "blackhole",
    title: "SINGULARIDADE DE BOLSÃO",
    durationMs: 3800,
    messages: [
      "Erro 88: o tempo é uma construção social e ela acabou de colapsar sobre si mesma.",
      "Você criou um buraco negro doméstico. Favor não alimentar.",
      "Toda a interface foi comprimida a um ponto sem retorno. Pelo menos economizou espaço.",
    ],
  },
  paradox: {
    id: "paradox",
    title: "PARADOXO DE DUPLA INSTÂNCIA",
    durationMs: 3800,
    messages: [
      "Você encontrou você mesmo saindo antes de você entrar. Os dois pediram reembolso.",
      "Conflito de merge no espaço-tempo: impossível fazer rebase da terça-feira.",
      "Duas linhas temporais ocuparam o mesmo gabinete. A física chamou o síndico.",
    ],
  },
  rewind: {
    id: "rewind",
    title: "REBOBINAMENTO DE EMERGÊNCIA",
    durationMs: 3400,
    messages: [
      "Nada aconteceu. Ou aconteceu? Verifique se você ainda tem as mesmas meias.",
      "A fita do universo enganchou no cabeçote. Rebobinamos com uma caneta BIC.",
      "Você viajou exatamente 9 segundos para trás. Aproveite com sabedoria.",
    ],
  },
  melt: {
    id: "melt",
    title: "LIQUEFAÇÃO DE RELÓGIOS",
    durationMs: 3800,
    messages: [
      "Salvador Dalí ligou e pediu o painel de controle de volta.",
      "A temperatura do núcleo derreteu o presente. Recomendamos usar um rodo.",
      "O tempo escorreu pelo ralo do laboratório. Ninguém fechou a tampa.",
    ],
  },
  almost1955: {
    id: "almost1955",
    title: "DESCARGA ATMOSFÉRICA DE 1955",
    durationMs: 3600,
    messages: [
      "O raio caiu na torre do relógio, mas o cabo engatou no galho errado. Quase funcionou.",
      "5 de novembro de 1955 localizado! Porém faltou 0,01 GW e um cabide de arame.",
      "Você sentiu o cheiro de ozônio de 1955 por meio segundo antes do disjuntor desarmar.",
    ],
    secretOnly: true,
  },
};

export const STANDARD_ENDING_IDS: EndingId[] = [
  "cracks",
  "explosion",
  "blackhole",
  "paradox",
  "rewind",
  "melt",
];

const URL_ALIAS_MAP: Record<string, EndingId> = {
  trinca: "cracks",
  cracks: "cracks",
  explosao: "explosion",
  explosion: "explosion",
  buraconegro: "blackhole",
  blackhole: "blackhole",
  paradoxo: "paradox",
  paradox: "paradox",
  rebobinar: "rewind",
  rewind: "rewind",
  derretimento: "melt",
  melt: "melt",
  "1955": "almost1955",
  almost1955: "almost1955",
};

export function resolveEndingAlias(param: string | null | undefined): EndingId | null {
  if (!param) return null;
  const key = param.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  return URL_ALIAS_MAP[key] ?? null;
}

export function pickRandomEnding(lastEnding: EndingId | null): {
  id: EndingId;
  message: string;
} {
  const pool = STANDARD_ENDING_IDS.filter((id) => id !== lastEnding);
  const chosenId = pool[Math.floor(Math.random() * pool.length)] ?? "explosion";
  const cfg = ENDINGS[chosenId];
  const msg = cfg.messages[Math.floor(Math.random() * cfg.messages.length)];
  return { id: chosenId, message: msg };
}
