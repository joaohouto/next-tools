export type EditTool =
  | "select"
  | "highlighter"
  | "pen"
  | "rect"
  | "ellipse"
  | "arrow"
  | "line"
  | "text"
  | "step"
  | "pixelate"
  | "crop";

export type FillMode = "none" | "soft" | "solid";
export type TextBgMode = "none" | "pill";
export type ExportFormat = "image/png" | "image/jpeg" | "image/webp";

export interface Point {
  x: number;
  y: number;
}

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StrokeAnnotation {
  id: string;
  type: "highlighter" | "pen";
  points: Point[];
  color: string;
  strokeWidth: number;
  opacity: number;
}

export interface ShapeAnnotation {
  id: string;
  type: "rect" | "ellipse";
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  strokeWidth: number;
  fillMode: FillMode;
}

export interface LineAnnotation {
  id: string;
  type: "arrow" | "line";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  strokeWidth: number;
}

export interface TextAnnotation {
  id: string;
  type: "text";
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize: number;
  background: TextBgMode;
}

export interface PixelateAnnotation {
  id: string;
  type: "pixelate";
  x: number;
  y: number;
  width: number;
  height: number;
  blockSize: number;
}

export interface StepAnnotation {
  id: string;
  type: "step";
  x: number;
  y: number;
  number: number;
  radius: number;
  color: string;
}

export type Annotation =
  | StrokeAnnotation
  | ShapeAnnotation
  | LineAnnotation
  | TextAnnotation
  | StepAnnotation
  | PixelateAnnotation;

export interface EditorSnapshot {
  imageDataUrl: string;
  width: number;
  height: number;
  annotations: Annotation[];
}

export type HandleId =
  | "nw"
  | "ne"
  | "sw"
  | "se"
  | "start"
  | "end";

export const SOLID_COLORS = [
  "#EF4444", // Vermelho
  "#F97316", // Laranja
  "#EAB308", // Amarelo
  "#22C55E", // Verde
  "#0EA5E9", // Azul
  "#8B5CF6", // Roxo
  "#EC4899", // Rosa
  "#111827", // Preto
  "#FFFFFF", // Branco
];

export const HIGHLIGHTER_COLORS = [
  "#FDE047", // Amarelo neon
  "#86EFAC", // Verde neon
  "#7DD3FC", // Azul neon
  "#F9A8D4", // Rosa neon
  "#FDBA74", // Laranja neon
  "#D8B4FE", // Roxo neon
];

export const CROP_PRESETS: { label: string; ratio: number | null }[] = [
  { label: "Livre", ratio: null },
  { label: "1:1", ratio: 1 },
  { label: "4:3", ratio: 4 / 3 },
  { label: "16:9", ratio: 16 / 9 },
  { label: "9:16", ratio: 9 / 16 },
];
