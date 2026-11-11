import {
  Atom,
  LockKey,
  Notepad,
  QrCode,
  Ruler,
  Fingerprint,
  Scan,
  TerminalWindow,
  Timer,
  Smiley,
  Camera,
  AppWindow,
  Signature,
  Notebook,
  GitDiff,
  FilePdf,
  Images,
  MapPin,
  BracketsCurly,
  Lightning,
  Planet,
  BookBookmark,
  FilmStrip,
  SquaresFour,
} from "@phosphor-icons/react/dist/ssr";

import type { ToolUsageRecord } from "@/hooks/use-tool-usage";

export type PageCategory =
  | "Documentos & PDF"
  | "Imagem & Design"
  | "Texto, Código & Segurança"
  | "Produtividade & Comunicação"
  | "Sensores, Mapas & Outros";

export const UNORDERED_LIST = [
  // Documentos & PDF — manipulação de documentos, normas acadêmicas e folhas para impressão
  {
    title: "PDF",
    description:
      "Mescle, divida, organize, comprima e converta arquivos PDF sem upload.",
    path: "/pdf",
    icon: <FilePdf />,
    category: "Documentos & PDF" as PageCategory,
  },
  {
    title: "OCR",
    description:
      "Extraia texto de imagens com reconhecimento óptico de caracteres.",
    path: "/ocr",
    icon: <Scan />,
    category: "Documentos & PDF" as PageCategory,
  },
  {
    title: "ABNT",
    description:
      "Formate referências bibliográficas e citações nas normas ABNT NBR 6023 e NBR 10520.",
    path: "/abnt",
    icon: <BookBookmark />,
    category: "Documentos & PDF" as PageCategory,
  },
  {
    title: "Redação",
    description:
      "Gere folhas de redação personalizadas prontas para impressão.",
    path: "/essay",
    icon: <Notepad />,
    category: "Documentos & PDF" as PageCategory,
  },
  {
    title: "Caligrafia",
    description:
      "Crie folhas de exercício de caligrafia com pauta guia para impressão.",
    path: "/calligraphy",
    icon: <Signature />,
    category: "Documentos & PDF" as PageCategory,
  },
  {
    title: "Pautas",
    description:
      "Gere folhas pautadas personalizadas com espaçamento e margens configuráveis.",
    path: "/line-sheet",
    icon: <Notebook />,
    category: "Documentos & PDF" as PageCategory,
  },

  // Imagem & Design — edição de mídia, gráficos vetoriais e captura visual
  {
    title: "Imagens",
    description:
      "Comprima, converta, redimensione e edite imagens direto no navegador.",
    path: "/image",
    icon: <Images />,
    category: "Imagem & Design" as PageCategory,
  },
  {
    title: "Mosaico",
    description:
      "Monte mosaicos e colagens com suas fotos, escolha o layout e a proporção, e baixe em alta resolução.",
    path: "/mosaic",
    icon: <SquaresFour />,
    category: "Imagem & Design" as PageCategory,
  },
  {
    title: "Quadros",
    description:
      "Extraia quadros de um vídeo pela timeline, adicione legendas e exporte em PDF ou imagem única.",
    path: "/frames",
    icon: <FilmStrip />,
    category: "Imagem & Design" as PageCategory,
  },
  {
    title: "Ícone",
    description:
      "Crie e exporte ícones personalizados para apps, projetos e apresentações.",
    path: "/icon",
    icon: <Atom />,
    category: "Imagem & Design" as PageCategory,
  },
  {
    title: "Texto Circular",
    description:
      "Gere textos em formato circular com fontes do Google Fonts e exporte como SVG vetorial.",
    path: "/circular-text",
    icon: <Planet />,
    category: "Imagem & Design" as PageCategory,
  },
  {
    title: "QRCode",
    description:
      "Crie QR codes a partir de qualquer texto, URL ou dado instantaneamente.",
    path: "/qrcode",
    icon: <QrCode />,
    category: "Imagem & Design" as PageCategory,
  },
  {
    title: "Webcam",
    description: "Visualize e capture vídeo e fotos diretamente pela webcam.",
    path: "/webcam",
    icon: <Camera />,
    category: "Imagem & Design" as PageCategory,
  },

  // Texto, Código & Segurança — análise de dados, expressões, criptografia e caracteres
  {
    title: "Senha",
    description:
      "Gere senhas fortes e aleatórias com controle de comprimento e caracteres.",
    path: "/password",
    icon: <LockKey />,
    category: "Texto, Código & Segurança" as PageCategory,
  },
  {
    title: "Diferença",
    description: "Compare dois textos e visualize as diferenças linha a linha.",
    path: "/diff",
    icon: <GitDiff />,
    category: "Texto, Código & Segurança" as PageCategory,
  },
  {
    title: "Regex",
    description:
      "Teste e construa expressões regulares com destaque de correspondências em tempo real.",
    path: "/regex",
    icon: <BracketsCurly />,
    category: "Texto, Código & Segurança" as PageCategory,
  },
  {
    title: "Forense",
    description:
      "Analise metadados, hash e propriedades ocultas de qualquer arquivo.",
    path: "/forensic",
    icon: <Fingerprint />,
    category: "Texto, Código & Segurança" as PageCategory,
  },
  {
    title: "Emoji",
    description:
      "Encontre e copie emojis rapidamente com busca por nome ou categoria.",
    path: "/emoji",
    icon: <Smiley />,
    category: "Texto, Código & Segurança" as PageCategory,
  },

  // Produtividade & Comunicação — foco, apresentação e atalhos rápidos
  {
    title: "Pomodoro",
    description:
      "Temporizador Pomodoro para sessões de foco e pausas organizadas.",
    path: "/pomodoro",
    icon: <Timer />,
    category: "Produtividade & Comunicação" as PageCategory,
  },
  {
    title: "Teleprompter",
    description:
      "Leia scripts com rolagem automática e controle de velocidade.",
    path: "/teleprompter",
    icon: <TerminalWindow />,
    category: "Produtividade & Comunicação" as PageCategory,
  },
  {
    title: "ZapLink",
    description:
      "Abra conversas no WhatsApp sem precisar salvar o número na agenda.",
    path: "/zaplink",
    icon: <AppWindow />,
    category: "Produtividade & Comunicação" as PageCategory,
  },

  // Sensores, Mapas & Outros — geolocalização, sensores físicos e experimentos
  {
    title: "Coordenadas",
    description:
      "Localize, converta e compartilhe coordenadas geográficas com mapa interativo e busca de endereços.",
    path: "/coordinates",
    icon: <MapPin />,
    category: "Sensores, Mapas & Outros" as PageCategory,
  },
  {
    title: "Nível",
    description:
      "Meça inclinação de superfícies com o acelerômetro do dispositivo.",
    path: "/level",
    icon: <Ruler />,
    category: "Sensores, Mapas & Outros" as PageCategory,
  },
  {
    title: "Máquina do Tempo",
    description:
      "Programe uma viagem no tempo com um painel de controle completo — e nada confiável.",
    path: "/time-machine",
    icon: <Lightning />,
    category: "Sensores, Mapas & Outros" as PageCategory,
  },
];

export const PAGE_LIST = [...UNORDERED_LIST].sort((a, b) =>
  a.title.localeCompare(b.title),
);

export const CATEGORY_ORDER: PageCategory[] = [
  "Documentos & PDF",
  "Imagem & Design",
  "Texto, Código & Segurança",
  "Produtividade & Comunicação",
  "Sensores, Mapas & Outros",
];

export function getSortedByUsage(usage: ToolUsageRecord = {}) {
  return [...UNORDERED_LIST].sort((a, b) => {
    const diff = (usage[b.path] ?? 0) - (usage[a.path] ?? 0);
    return diff !== 0 ? diff : a.title.localeCompare(b.title);
  });
}
