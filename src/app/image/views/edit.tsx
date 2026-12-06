"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import ReactCrop, {
  centerCrop,
  makeAspectCrop,
  type PercentCrop,
} from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowUpRight,
  Check,
  Checkerboard,
  Circle,
  Copy,
  Crop as CropIcon,
  Cursor,
  DownloadSimple as Download,
  FlipHorizontal,
  Highlighter,
  LineSegment,
  Minus,
  NumberCircleOne,
  PencilSimple,
  Plus,
  Rectangle,
  TextT,
  Trash,
  X,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { fileToDataUrl, loadImage } from "../helpers";
import { BackBtn, ControlsBar } from "../shared";
import {
  CROP_PRESETS,
  HIGHLIGHTER_COLORS,
  SOLID_COLORS,
  type Annotation,
  type EditTool,
  type EditorSnapshot,
  type ExportFormat,
  type FillMode,
  type HandleId,
  type Point,
  type StepAnnotation,
  type TextAnnotation,
  type TextBgMode,
} from "./edit-types";
import {
  cropImageAndShiftAnnotations,
  exportSceneBlob,
  flattenAndTransform,
  getContrastColor,
  hitTestAnnotation,
  hitTestHandle,
  normalizeRect,
  renderScene,
  resizeAnnotationByHandle,
  translateAnnotation,
} from "./edit-renderer";

interface ToolDef {
  id: EditTool;
  label: string;
  shortcut: string;
  icon: React.ReactNode;
}

const TOOLS: ToolDef[] = [
  { id: "select",      label: "Selecionar",   shortcut: "V", icon: <Cursor size={16} /> },
  { id: "highlighter", label: "Marca-texto",  shortcut: "H", icon: <Highlighter size={16} /> },
  { id: "pen",         label: "Caneta",       shortcut: "P", icon: <PencilSimple size={16} /> },
  { id: "rect",        label: "Caixa",        shortcut: "R", icon: <Rectangle size={16} /> },
  { id: "ellipse",     label: "Elipse",       shortcut: "O", icon: <Circle size={16} /> },
  { id: "arrow",       label: "Seta",         shortcut: "A", icon: <ArrowUpRight size={16} /> },
  { id: "line",        label: "Linha",        shortcut: "L", icon: <LineSegment size={16} /> },
  { id: "text",        label: "Texto",        shortcut: "T", icon: <TextT size={16} /> },
  { id: "step",        label: "Passos",       shortcut: "N", icon: <NumberCircleOne size={16} /> },
  { id: "pixelate",    label: "Pixelar",      shortcut: "B", icon: <Checkerboard size={16} /> },
  { id: "crop",        label: "Recortar",     shortcut: "C", icon: <CropIcon size={16} /> },
];

const DEFAULT_CROP: PercentCrop = {
  unit: "%",
  x: 10,
  y: 10,
  width: 80,
  height: 80,
};

function makeCenteredAspectCrop(
  aspect: number | null,
  imgWidth: number,
  imgHeight: number,
): PercentCrop {
  if (!aspect || imgWidth <= 0 || imgHeight <= 0) return DEFAULT_CROP;
  let base = makeAspectCrop({ unit: "%", width: 80 }, aspect, imgWidth, imgHeight);
  if (base.height > 90) {
    base = makeAspectCrop({ unit: "%", height: 80 }, aspect, imgWidth, imgHeight);
  }
  return centerCrop(base, imgWidth, imgHeight);
}

type DragState =
  | { kind: "draw"; start: Point; draft: Annotation }
  | { kind: "move"; id: string; last: Point; moved: boolean }
  | { kind: "resize"; id: string; handle: HandleId };

interface TextDraft {
  editingId: string | null;
  x: number;
  y: number;
  text: string;
}

function makeId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function snapAngle(start: Point, end: Point): Point {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const step = Math.PI / 12; // 15°
  const snapped = Math.round(angle / step) * step;
  return {
    x: start.x + Math.cos(snapped) * dist,
    y: start.y + Math.sin(snapped) * dist,
  };
}

export function EditView({ file, onBack }: { file: File; onBack: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textInputRef = useRef<HTMLTextAreaElement>(null);

  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [history, setHistory] = useState<EditorSnapshot[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tool, setTool] = useState<EditTool>("highlighter");

  // Style settings
  const [color, setColor] = useState("#EF4444");
  const [highlighterColor, setHighlighterColor] = useState("#FDE047");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [highlighterWidth, setHighlighterWidth] = useState(26);
  const [fontSize, setFontSize] = useState(28);
  const [stepRadius, setStepRadius] = useState(20);
  const [nextStepNumber, setNextStepNumber] = useState(1);
  const [pixelBlockSize, setPixelBlockSize] = useState(14);
  const [fillMode, setFillMode] = useState<FillMode>("none");
  const [textBg, setTextBg] = useState<TextBgMode>("pill");

  // Crop state
  const [crop, setCrop] = useState<PercentCrop>(DEFAULT_CROP);
  const [cropAspect, setCropAspect] = useState<number | null>(null);

  // Text inline editing
  const [textDraft, setTextDraft] = useState<TextDraft | null>(null);

  // Export state
  const [exportFormat, setExportFormat] = useState<ExportFormat>("image/png");
  const [exporting, setExporting] = useState(false);

  // Interactive refs
  const dragRef = useRef<DragState | null>(null);
  const [draftAnnotation, setDraftAnnotation] = useState<Annotation | null>(null);
  const [displayScale, setDisplayScale] = useState(1);

  const activeColor = tool === "highlighter" ? highlighterColor : color;

  // Load initial image
  useEffect(() => {
    let cancelled = false;
    fileToDataUrl(file)
      .then(async (dataUrl) => {
        const loaded = await loadImage(dataUrl);
        if (cancelled) return;
        const baseScale = Math.max(1, Math.min(loaded.naturalWidth, loaded.naturalHeight) / 720);
        setStrokeWidth(Math.max(2, Math.round(4 * baseScale)));
        setHighlighterWidth(Math.max(14, Math.round(26 * baseScale)));
        setFontSize(Math.max(16, Math.round(28 * baseScale)));
        setStepRadius(Math.max(14, Math.round(20 * baseScale)));
        setNextStepNumber(1);
        setPixelBlockSize(Math.max(8, Math.round(14 * baseScale)));
        setImg(loaded);
        setAnnotations([]);
        setHistory([
          {
            imageDataUrl: dataUrl,
            width: loaded.naturalWidth,
            height: loaded.naturalHeight,
            annotations: [],
          },
        ]);
        setHistoryIndex(0);
      })
      .catch(() => {
        if (!cancelled) toast.error("Não foi possível carregar a imagem.");
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  // Push new snapshot to history
  const pushHistory = useCallback(
    (nextAnnotations: Annotation[], nextImage?: { dataUrl: string; width: number; height: number }) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        const current = sliced[sliced.length - 1];
        const snapshot: EditorSnapshot = {
          imageDataUrl: nextImage ? nextImage.dataUrl : current.imageDataUrl,
          width: nextImage ? nextImage.width : current.width,
          height: nextImage ? nextImage.height : current.height,
          annotations: nextAnnotations,
        };
        const updated = [...sliced, snapshot].slice(-40);
        setHistoryIndex(updated.length - 1);
        return updated;
      });
    },
    [historyIndex],
  );

  // Restore snapshot on undo/redo
  const restoreSnapshot = useCallback(
    async (index: number) => {
      const snap = history[index];
      if (!snap) return;
      setHistoryIndex(index);
      setAnnotations(snap.annotations);
      setSelectedId(null);
      setTextDraft(null);
      if (!img || img.src !== snap.imageDataUrl) {
        const loaded = await loadImage(snap.imageDataUrl);
        setImg(loaded);
      }
    },
    [history, img],
  );

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex >= 0 && historyIndex < history.length - 1;

  const undo = useCallback(() => {
    if (canUndo) void restoreSnapshot(historyIndex - 1);
  }, [canUndo, historyIndex, restoreSnapshot]);

  const redo = useCallback(() => {
    if (canRedo) void restoreSnapshot(historyIndex + 1);
  }, [canRedo, historyIndex, restoreSnapshot]);

  // Keep displayScale synced with rendered canvas size
  const updateDisplayScale = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width > 0) {
      setDisplayScale(canvas.width / rect.width);
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    updateDisplayScale();
    const ro = new ResizeObserver(updateDisplayScale);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [img, updateDisplayScale]);

  // Render scene whenever image, annotations, draft, or selection changes
  const visibleAnnotations = useMemo(() => {
    const base = textDraft?.editingId
      ? annotations.filter((a) => a.id !== textDraft.editingId)
      : annotations;
    return draftAnnotation ? [...base, draftAnnotation] : base;
  }, [annotations, draftAnnotation, textDraft]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !img) return;
    if (canvas.width !== img.naturalWidth || canvas.height !== img.naturalHeight) {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderScene(
      ctx,
      img,
      visibleAnnotations,
      tool === "crop" ? null : selectedId,
      displayScale,
    );
  }, [img, visibleAnnotations, selectedId, tool, displayScale]);

  // Focus inline text input when opened
  useEffect(() => {
    if (textDraft) {
      requestAnimationFrame(() => textInputRef.current?.focus());
    }
  }, [textDraft]);

  const commitTextDraft = useCallback(() => {
    if (!textDraft) return;
    const trimmed = textDraft.text.trim();
    if (!trimmed) {
      if (textDraft.editingId) {
        const next = annotations.filter((a) => a.id !== textDraft.editingId);
        setAnnotations(next);
        pushHistory(next);
      }
      setTextDraft(null);
      return;
    }

    if (textDraft.editingId) {
      const next = annotations.map((a) =>
        a.id === textDraft.editingId && a.type === "text"
          ? { ...a, text: trimmed, color, fontSize, background: textBg }
          : a,
      );
      setAnnotations(next);
      setSelectedId(textDraft.editingId);
      pushHistory(next);
    } else {
      const newAnn: TextAnnotation = {
        id: makeId(),
        type: "text",
        x: textDraft.x,
        y: textDraft.y,
        text: trimmed,
        color,
        fontSize,
        background: textBg,
      };
      const next = [...annotations, newAnn];
      setAnnotations(next);
      setSelectedId(newAnn.id);
      pushHistory(next);
    }
    setTextDraft(null);
  }, [textDraft, annotations, color, fontSize, textBg, pushHistory]);

  const deleteSelected = useCallback(() => {
    if (!selectedId) return;
    const next = annotations.filter((a) => a.id !== selectedId);
    setAnnotations(next);
    setSelectedId(null);
    pushHistory(next);
  }, [selectedId, annotations, pushHistory]);

  const clearAnnotations = useCallback(() => {
    if (annotations.length === 0) return;
    setAnnotations([]);
    setSelectedId(null);
    setTextDraft(null);
    pushHistory([]);
  }, [annotations.length, pushHistory]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        if (inInput) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        if (inInput) return;
        e.preventDefault();
        redo();
        return;
      }

      if (inInput) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedId) {
          e.preventDefault();
          deleteSelected();
        }
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        setSelectedId(null);
        if (tool !== "select") {
          setTool("select");
        }
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toUpperCase();
      const matched = TOOLS.find((t) => t.shortcut === key);
      if (matched) {
        e.preventDefault();
        if (matched.id === "crop" && img) {
          setCrop(makeCenteredAspectCrop(cropAspect, img.naturalWidth, img.naturalHeight));
        }
        setTool(matched.id);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo, selectedId, deleteSelected, tool, img, cropAspect]);

  // Pointer coordinate helper
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === "crop" || !img) return;
    if (textDraft) {
      commitTextDraft();
      return;
    }

    const pt = getCanvasPoint(e);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!pt || !canvas || !ctx) return;

    canvas.setPointerCapture(e.pointerId);

    if (tool === "select") {
      // Check resize handle on currently selected annotation first
      if (selectedId) {
        const sel = annotations.find((a) => a.id === selectedId);
        if (sel) {
          const handle = hitTestHandle(sel, pt, displayScale);
          if (handle) {
            dragRef.current = { kind: "resize", id: sel.id, handle };
            return;
          }
        }
      }

      const hit = hitTestAnnotation(ctx, annotations, pt, displayScale);
      if (hit) {
        setSelectedId(hit.id);
        dragRef.current = { kind: "move", id: hit.id, last: pt, moved: false };
      } else {
        setSelectedId(null);
      }
      return;
    }

    if (tool === "text") {
      const hit = hitTestAnnotation(ctx, annotations, pt, displayScale);
      if (hit && hit.type === "text") {
        setColor(hit.color);
        setFontSize(hit.fontSize);
        setTextBg(hit.background);
        setTextDraft({ editingId: hit.id, x: hit.x, y: hit.y, text: hit.text });
      } else {
        setTextDraft({ editingId: null, x: pt.x, y: pt.y, text: "" });
      }
      return;
    }

    if (tool === "step") {
      const newStep: StepAnnotation = {
        id: makeId(),
        type: "step",
        x: pt.x,
        y: pt.y,
        number: nextStepNumber,
        radius: stepRadius,
        color,
      };
      const next = [...annotations, newStep];
      setAnnotations(next);
      setSelectedId(newStep.id);
      setNextStepNumber((n) => n + 1);
      pushHistory(next);
      return;
    }

    setSelectedId(null);
    const id = makeId();
    let draft: Annotation;

    switch (tool) {
      case "highlighter":
        draft = {
          id,
          type: "highlighter",
          points: [pt],
          color: highlighterColor,
          strokeWidth: highlighterWidth,
          opacity: 0.42,
        };
        break;
      case "pen":
        draft = {
          id,
          type: "pen",
          points: [pt],
          color,
          strokeWidth,
          opacity: 1,
        };
        break;
      case "rect":
      case "ellipse":
        draft = {
          id,
          type: tool,
          x: pt.x,
          y: pt.y,
          width: 0,
          height: 0,
          color,
          strokeWidth,
          fillMode,
        };
        break;
      case "arrow":
      case "line":
        draft = {
          id,
          type: tool,
          x1: pt.x,
          y1: pt.y,
          x2: pt.x,
          y2: pt.y,
          color,
          strokeWidth,
        };
        break;
      case "pixelate":
        draft = {
          id,
          type: "pixelate",
          x: pt.x,
          y: pt.y,
          width: 0,
          height: 0,
          blockSize: pixelBlockSize,
        };
        break;
    }

    dragRef.current = { kind: "draw", start: pt, draft };
    setDraftAnnotation(draft);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const pt = getCanvasPoint(e);
    if (!pt) return;

    if (drag.kind === "move") {
      const dx = pt.x - drag.last.x;
      const dy = pt.y - drag.last.y;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        drag.moved = true;
        drag.last = pt;
        setAnnotations((prev) =>
          prev.map((a) => (a.id === drag.id ? translateAnnotation(a, dx, dy) : a)),
        );
      }
      return;
    }

    if (drag.kind === "resize") {
      setAnnotations((prev) =>
        prev.map((a) =>
          a.id === drag.id ? resizeAnnotationByHandle(a, drag.handle, pt) : a,
        ),
      );
      return;
    }

    const { start, draft } = drag;
    let updated: Annotation = draft;

    if (draft.type === "highlighter" || draft.type === "pen") {
      if (e.shiftKey) {
        const dx = pt.x - start.x;
        const dy = pt.y - start.y;
        const end: Point =
          Math.abs(dx) >= Math.abs(dy) ? { x: pt.x, y: start.y } : { x: start.x, y: pt.y };
        updated = { ...draft, points: [start, end] };
      } else {
        const last = draft.points[draft.points.length - 1];
        if (Math.hypot(pt.x - last.x, pt.y - last.y) >= 1.5) {
          updated = { ...draft, points: [...draft.points, pt] };
        }
      }
    } else if (draft.type === "rect" || draft.type === "ellipse" || draft.type === "pixelate") {
      let w = pt.x - start.x;
      let h = pt.y - start.y;
      if (e.shiftKey) {
        const side = Math.max(Math.abs(w), Math.abs(h));
        w = side * (w < 0 ? -1 : 1);
        h = side * (h < 0 ? -1 : 1);
      }
      updated = { ...draft, width: w, height: h };
    } else if (draft.type === "arrow" || draft.type === "line") {
      const end = e.shiftKey ? snapAngle(start, pt) : pt;
      updated = { ...draft, x2: end.x, y2: end.y };
    }

    drag.draft = updated;
    setDraftAnnotation(updated);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    canvasRef.current?.releasePointerCapture(e.pointerId);

    if (drag.kind === "move") {
      if (drag.moved) {
        setAnnotations((curr) => {
          pushHistory(curr);
          return curr;
        });
      }
      return;
    }

    if (drag.kind === "resize") {
      setAnnotations((curr) => {
        pushHistory(curr);
        return curr;
      });
      return;
    }

    const { draft } = drag;
    setDraftAnnotation(null);

    // Ignore accidental tiny clicks without drag
    if (draft.type === "rect" || draft.type === "ellipse" || draft.type === "pixelate") {
      const norm = normalizeRect(draft.x, draft.y, draft.width, draft.height);
      if (norm.width < 4 && norm.height < 4) return;
      const normalizedDraft = { ...draft, ...norm };
      const next = [...annotations, normalizedDraft];
      setAnnotations(next);
      pushHistory(next);
      return;
    }
    if (draft.type === "arrow" || draft.type === "line") {
      if (Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) < 5) return;
    }

    const next = [...annotations, draft];
    setAnnotations(next);
    pushHistory(next);
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (tool !== "select" || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const pt: Point = {
      x: ((e.clientX - rect.left) / rect.width) * canvasRef.current.width,
      y: ((e.clientY - rect.top) / rect.height) * canvasRef.current.height,
    };
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;
    const hit = hitTestAnnotation(ctx, annotations, pt, displayScale);
    if (hit && hit.type === "text") {
      setColor(hit.color);
      setFontSize(hit.fontSize);
      setTextBg(hit.background);
      setTextDraft({ editingId: hit.id, x: hit.x, y: hit.y, text: hit.text });
    }
  };

  // Update currently selected annotation property
  const selectedAnnotation = useMemo(
    () => annotations.find((a) => a.id === selectedId) ?? null,
    [annotations, selectedId],
  );

  const updateSelected = (updater: (ann: Annotation) => Annotation) => {
    if (!selectedId) return;
    const next = annotations.map((a) => (a.id === selectedId ? updater(a) : a));
    setAnnotations(next);
    pushHistory(next);
  };

  const handleColorPick = (c: string) => {
    if (tool === "highlighter" || selectedAnnotation?.type === "highlighter") {
      setHighlighterColor(c);
    } else {
      setColor(c);
    }
    if (selectedAnnotation && selectedAnnotation.type !== "pixelate") {
      updateSelected((a) => (a.type !== "pixelate" ? { ...a, color: c } : a));
    }
  };

  // Crop & transform actions
  const applyCrop = async () => {
    if (!img || !crop.width || !crop.height) return;
    const rect = {
      x: (crop.x / 100) * img.naturalWidth,
      y: (crop.y / 100) * img.naturalHeight,
      width: (crop.width / 100) * img.naturalWidth,
      height: (crop.height / 100) * img.naturalHeight,
    };
    if (rect.width < 10 || rect.height < 10) {
      toast.error("Área de recorte muito pequena.");
      return;
    }
    const result = cropImageAndShiftAnnotations(img, annotations, rect);
    const loaded = await loadImage(result.dataUrl);
    setImg(loaded);
    setAnnotations(result.annotations);
    setSelectedId(null);
    pushHistory(result.annotations, {
      dataUrl: result.dataUrl,
      width: result.width,
      height: result.height,
    });
    setTool("select");
    toast.success(`Imagem recortada para ${result.width} × ${result.height} px`);
  };

  const applyTransform = async (kind: "rotate-cw" | "flip-h") => {
    if (!img) return;
    const result = flattenAndTransform(img, annotations, kind);
    const loaded = await loadImage(result.dataUrl);
    setImg(loaded);
    setAnnotations([]);
    setSelectedId(null);
    pushHistory([], {
      dataUrl: result.dataUrl,
      width: result.width,
      height: result.height,
    });
  };

  // Export actions
  const copyToClipboard = async () => {
    if (!img) return;
    setExporting(true);
    try {
      const blob = await exportSceneBlob(img, annotations, "image/png");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast.success("Imagem copiada para a área de transferência!");
    } catch {
      toast.error("Não foi possível copiar a imagem.");
    } finally {
      setExporting(false);
    }
  };

  const downloadImage = async () => {
    if (!img) return;
    setExporting(true);
    try {
      const blob = await exportSceneBlob(img, annotations, exportFormat);
      const url = URL.createObjectURL(blob);
      const ext = exportFormat === "image/png" ? "png" : exportFormat === "image/jpeg" ? "jpg" : "webp";
      Object.assign(document.createElement("a"), {
        href: url,
        download: `${file.name.replace(/\.[^.]+$/, "")}-editada.${ext}`,
      }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error("Erro ao exportar imagem.");
    } finally {
      setExporting(false);
    }
  };

  // Determine which contextual controls to show
  const effectiveType = selectedAnnotation ? selectedAnnotation.type : tool;
  const showColorPicker =
    effectiveType === "highlighter" ||
    effectiveType === "pen" ||
    effectiveType === "rect" ||
    effectiveType === "ellipse" ||
    effectiveType === "arrow" ||
    effectiveType === "line" ||
    effectiveType === "text" ||
    effectiveType === "step";

  const paletteColors =
    effectiveType === "highlighter" ? HIGHLIGHTER_COLORS : SOLID_COLORS;

  const currentColorValue =
    selectedAnnotation && selectedAnnotation.type !== "pixelate"
      ? selectedAnnotation.color
      : activeColor;

  const showStrokeSlider =
    effectiveType === "highlighter" ||
    effectiveType === "pen" ||
    effectiveType === "rect" ||
    effectiveType === "ellipse" ||
    effectiveType === "arrow" ||
    effectiveType === "line";

  const showFillMode = effectiveType === "rect" || effectiveType === "ellipse";
  const showTextControls = effectiveType === "text";
  const showStepControls = effectiveType === "step";
  const showPixelControls = effectiveType === "pixelate";

  const maxStroke = img ? Math.max(40, Math.round(Math.min(img.naturalWidth, img.naturalHeight) * 0.08)) : 60;
  const maxFont = img ? Math.max(72, Math.round(Math.min(img.naturalWidth, img.naturalHeight) * 0.14)) : 96;
  const maxStepRadius = img ? Math.max(48, Math.round(Math.min(img.naturalWidth, img.naturalHeight) * 0.08)) : 64;

  return (
    <div className="flex flex-col gap-4">
      {/* Top header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <BackBtn onClick={onBack} />
          {img && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {img.naturalWidth} × {img.naturalHeight} px
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-8 px-2.5 gap-1.5 text-xs"
            onClick={undo}
            disabled={!canUndo}
            title="Desfazer (Ctrl+Z)"
          >
            <ArrowCounterClockwise size={14} />
            <span className="hidden sm:inline">Desfazer</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 px-2.5 gap-1.5 text-xs"
            onClick={redo}
            disabled={!canRedo}
            title="Refazer (Ctrl+Shift+Z)"
          >
            <ArrowClockwise size={14} />
            <span className="hidden sm:inline">Refazer</span>
          </Button>

          <div className="w-px h-5 bg-border mx-1" />

          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => applyTransform("rotate-cw")}
            disabled={!img || tool === "crop"}
            title="Girar 90°"
          >
            <ArrowClockwise size={15} />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => applyTransform("flip-h")}
            disabled={!img || tool === "crop"}
            title="Espelhar horizontalmente"
          >
            <FlipHorizontal size={15} />
          </Button>
          {annotations.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2.5 gap-1.5 text-xs text-destructive hover:text-destructive"
              onClick={clearAnnotations}
              title="Limpar todas as anotações"
            >
              <Trash size={14} />
              <span className="hidden sm:inline">Limpar</span>
            </Button>
          )}
        </div>
      </div>

      {/* Main toolbar + contextual options */}
      <ControlsBar>
        {/* Tool selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          {TOOLS.map((t) => {
            const active = tool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (textDraft) commitTextDraft();
                  if (t.id === "crop") {
                    if (img) {
                      setCrop(makeCenteredAspectCrop(cropAspect, img.naturalWidth, img.naturalHeight));
                    } else {
                      setCrop(DEFAULT_CROP);
                    }
                    setSelectedId(null);
                  }
                  setTool(t.id);
                }}
                title={`${t.label} (${t.shortcut})`}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors",
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-background hover:bg-muted text-foreground border-border",
                )}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Contextual properties bar */}
        {tool === "crop" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground mr-1">Proporção:</span>
              {CROP_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setCropAspect(p.ratio);
                    if (img) {
                      setCrop(makeCenteredAspectCrop(p.ratio, img.naturalWidth, img.naturalHeight));
                    } else {
                      setCrop(DEFAULT_CROP);
                    }
                  }}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs border transition-colors",
                    cropAspect === p.ratio
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background hover:bg-muted border-border",
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={() => setTool("select")}
              >
                <X size={14} /> Cancelar
              </Button>
              <Button
                size="sm"
                className="h-8 gap-1.5 text-xs"
                onClick={applyCrop}
              >
                <Check size={14} /> Aplicar recorte
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-2 border-t min-h-[34px]">
            {/* Color swatches */}
            {showColorPicker && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground mr-0.5">Cor:</span>
                {paletteColors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => handleColorPick(c)}
                    title={c}
                    className={cn(
                      "size-5 rounded-full border transition-transform hover:scale-110",
                      currentColorValue.toLowerCase() === c.toLowerCase()
                        ? "ring-2 ring-primary ring-offset-2 ring-offset-background scale-110"
                        : "border-foreground/20",
                    )}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <label
                  title="Cor personalizada"
                  className="relative size-5 rounded-full border border-dashed border-foreground/40 overflow-hidden cursor-pointer flex items-center justify-center text-[10px] text-muted-foreground hover:border-primary"
                  style={{ backgroundColor: currentColorValue }}
                >
                  <input
                    type="color"
                    value={currentColorValue}
                    onChange={(e) => handleColorPick(e.target.value)}
                    className="opacity-0 absolute inset-0 cursor-pointer"
                  />
                </label>
              </div>
            )}

            {/* Stroke width */}
            {showStrokeSlider && (
              <div className="flex items-center gap-2 min-w-[150px]">
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  Espessura:
                </span>
                <Slider
                  min={effectiveType === "highlighter" ? 8 : 1}
                  max={effectiveType === "highlighter" ? maxStroke * 2 : maxStroke}
                  step={1}
                  value={[
                    selectedAnnotation &&
                    "strokeWidth" in selectedAnnotation
                      ? selectedAnnotation.strokeWidth
                      : effectiveType === "highlighter"
                        ? highlighterWidth
                        : strokeWidth,
                  ]}
                  onValueChange={([v]) => {
                    if (effectiveType === "highlighter") setHighlighterWidth(v);
                    else setStrokeWidth(v);
                    if (selectedAnnotation && "strokeWidth" in selectedAnnotation) {
                      updateSelected((a) =>
                        "strokeWidth" in a ? { ...a, strokeWidth: v } : a,
                      );
                    }
                  }}
                  className="w-24"
                />
                <span className="text-xs tabular-nums text-muted-foreground w-6 text-right">
                  {selectedAnnotation && "strokeWidth" in selectedAnnotation
                    ? selectedAnnotation.strokeWidth
                    : effectiveType === "highlighter"
                      ? highlighterWidth
                      : strokeWidth}
                </span>
              </div>
            )}

            {/* Fill mode for rect / ellipse */}
            {showFillMode && (
              <div className="flex items-center gap-1">
                <span className="text-xs text-muted-foreground mr-1">Preenchimento:</span>
                {(
                  [
                    { value: "none", label: "Borda" },
                    { value: "soft", label: "Suave" },
                    { value: "solid", label: "Sólido" },
                  ] as const
                ).map((opt) => {
                  const active =
                    selectedAnnotation &&
                    (selectedAnnotation.type === "rect" || selectedAnnotation.type === "ellipse")
                      ? selectedAnnotation.fillMode === opt.value
                      : fillMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setFillMode(opt.value);
                        if (
                          selectedAnnotation &&
                          (selectedAnnotation.type === "rect" ||
                            selectedAnnotation.type === "ellipse")
                        ) {
                          updateSelected((a) =>
                            a.type === "rect" || a.type === "ellipse"
                              ? { ...a, fillMode: opt.value }
                              : a,
                          );
                        }
                      }}
                      className={cn(
                        "px-2 py-0.5 rounded-md text-xs border transition-colors",
                        active
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background hover:bg-muted border-border",
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Text controls */}
            {showTextControls && (
              <>
                <div className="flex items-center gap-2 min-w-[140px]">
                  <span className="text-xs text-muted-foreground">Tamanho:</span>
                  <Slider
                    min={12}
                    max={maxFont}
                    step={2}
                    value={[
                      selectedAnnotation?.type === "text"
                        ? selectedAnnotation.fontSize
                        : fontSize,
                    ]}
                    onValueChange={([v]) => {
                      setFontSize(v);
                      if (selectedAnnotation?.type === "text") {
                        updateSelected((a) =>
                          a.type === "text" ? { ...a, fontSize: v } : a,
                        );
                      }
                    }}
                    className="w-24"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-muted-foreground mr-1">Estilo:</span>
                  {(
                    [
                      { value: "pill", label: "Etiqueta" },
                      { value: "none", label: "Sem fundo" },
                    ] as const
                  ).map((opt) => {
                    const active =
                      selectedAnnotation?.type === "text"
                        ? selectedAnnotation.background === opt.value
                        : textBg === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          setTextBg(opt.value);
                          if (selectedAnnotation?.type === "text") {
                            updateSelected((a) =>
                              a.type === "text" ? { ...a, background: opt.value } : a,
                            );
                          }
                        }}
                        className={cn(
                          "px-2 py-0.5 rounded-md text-xs border transition-colors",
                          active
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background hover:bg-muted border-border",
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* Step badge controls */}
            {showStepControls && (
              <>
                <div className="flex items-center gap-2 min-w-[140px]">
                  <span className="text-xs text-muted-foreground">Tamanho:</span>
                  <Slider
                    min={10}
                    max={maxStepRadius}
                    step={2}
                    value={[
                      selectedAnnotation?.type === "step"
                        ? selectedAnnotation.radius
                        : stepRadius,
                    ]}
                    onValueChange={([v]) => {
                      setStepRadius(v);
                      if (selectedAnnotation?.type === "step") {
                        updateSelected((a) =>
                          a.type === "step" ? { ...a, radius: v } : a,
                        );
                      }
                    }}
                    className="w-24"
                  />
                  <span className="text-xs tabular-nums text-muted-foreground w-6 text-right">
                    {selectedAnnotation?.type === "step"
                      ? selectedAnnotation.radius
                      : stepRadius}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">
                    {selectedAnnotation?.type === "step" ? "Número:" : "Próximo:"}
                  </span>
                  <button
                    type="button"
                    aria-label="Diminuir número"
                    onClick={() => {
                      if (selectedAnnotation?.type === "step") {
                        updateSelected((a) =>
                          a.type === "step" ? { ...a, number: Math.max(1, a.number - 1) } : a,
                        );
                      } else {
                        setNextStepNumber((n) => Math.max(1, n - 1));
                      }
                    }}
                    className="size-6 rounded-md border bg-background hover:bg-muted flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Minus size={12} />
                  </button>
                  <span className="text-xs font-mono font-semibold tabular-nums w-6 text-center">
                    {selectedAnnotation?.type === "step"
                      ? selectedAnnotation.number
                      : nextStepNumber}
                  </span>
                  <button
                    type="button"
                    aria-label="Aumentar número"
                    onClick={() => {
                      if (selectedAnnotation?.type === "step") {
                        updateSelected((a) =>
                          a.type === "step" ? { ...a, number: Math.min(99, a.number + 1) } : a,
                        );
                      } else {
                        setNextStepNumber((n) => Math.min(99, n + 1));
                      }
                    }}
                    className="size-6 rounded-md border bg-background hover:bg-muted flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Plus size={12} />
                  </button>
                  {selectedAnnotation?.type !== "step" && nextStepNumber !== 1 && (
                    <button
                      type="button"
                      onClick={() => setNextStepNumber(1)}
                      className="px-2 py-0.5 rounded-md text-xs border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Reiniciar (1)
                    </button>
                  )}
                </div>
              </>
            )}

            {/* Pixelate intensity */}
            {showPixelControls && (
              <div className="flex items-center gap-2 min-w-[170px]">
                <span className="text-xs text-muted-foreground">Intensidade:</span>
                <Slider
                  min={6}
                  max={48}
                  step={2}
                  value={[
                    selectedAnnotation?.type === "pixelate"
                      ? selectedAnnotation.blockSize
                      : pixelBlockSize,
                  ]}
                  onValueChange={([v]) => {
                    setPixelBlockSize(v);
                    if (selectedAnnotation?.type === "pixelate") {
                      updateSelected((a) =>
                        a.type === "pixelate" ? { ...a, blockSize: v } : a,
                      );
                    }
                  }}
                  className="w-28"
                />
              </div>
            )}

            {/* Hint when in select mode with nothing selected */}
            {tool === "select" && !selectedAnnotation && (
              <span className="text-xs text-muted-foreground">
                Clique em uma anotação para mover, redimensionar ou editar. Duplo clique em texto para reescrever.
              </span>
            )}

            {/* Selected annotation delete button */}
            {selectedAnnotation && (
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2 gap-1 text-xs text-destructive hover:text-destructive ml-auto"
                onClick={deleteSelected}
              >
                <Trash size={13} /> Excluir
              </Button>
            )}
          </div>
        )}
      </ControlsBar>

      {/* Canvas workspace */}
      <div className="rounded-2xl border bg-muted/30 p-3 sm:p-4 flex items-center justify-center overflow-hidden min-h-[300px]">
        {!img ? (
          <p className="text-xs text-muted-foreground">Carregando imagem...</p>
        ) : tool === "crop" ? (
          <ReactCrop
            crop={crop}
            onChange={(_, percentCrop) => setCrop(percentCrop)}
            aspect={cropAspect ?? undefined}
            className="max-w-full"
          >
            <canvas
              ref={canvasRef}
              className="max-w-full max-h-[65vh] w-auto h-auto block rounded-lg shadow-sm"
            />
          </ReactCrop>
        ) : (
          <div className="relative inline-block max-w-full leading-none">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onDoubleClick={handleDoubleClick}
              className={cn(
                "max-w-full max-h-[65vh] w-auto h-auto block rounded-lg shadow-sm select-none touch-none",
                tool === "select"
                  ? "cursor-default"
                  : tool === "text"
                    ? "cursor-text"
                    : "cursor-crosshair",
              )}
            />

            {/* Inline floating text input */}
            {textDraft && (
              <textarea
                ref={textInputRef}
                value={textDraft.text}
                onChange={(e) =>
                  setTextDraft((prev) => (prev ? { ...prev, text: e.target.value } : null))
                }
                onBlur={commitTextDraft}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    setTextDraft(null);
                  } else if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    commitTextDraft();
                  }
                }}
                placeholder="Digite o texto..."
                rows={1}
                className="absolute z-10 min-w-[120px] resize-none rounded-md border-2 border-primary px-2 py-1 font-semibold outline-none shadow-md"
                style={{
                  left: `${(textDraft.x / img.naturalWidth) * 100}%`,
                  top: `${(textDraft.y / img.naturalHeight) * 100}%`,
                  fontSize: `${Math.max(12, fontSize / displayScale)}px`,
                  lineHeight: 1.25,
                  backgroundColor: textBg === "pill" ? color : "rgba(0,0,0,0.45)",
                  color: textBg === "pill" ? getContrastColor(color) : color,
                }}
              />
            )}
          </div>
        )}
      </div>

      {/* Contextual shortcut tip + export bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {tool === "highlighter" && "Dica: segure Shift para traçar um marca-texto perfeitamente reto."}
          {tool === "rect" && "Dica: segure Shift para desenhar um quadrado perfeito."}
          {tool === "ellipse" && "Dica: segure Shift para desenhar um círculo perfeito."}
          {(tool === "arrow" || tool === "line") && "Dica: segure Shift para alinhar em ângulos de 15°."}
          {tool === "text" && "Clique na imagem para adicionar texto. Enter confirma, Shift+Enter quebra linha."}
          {tool === "pixelate" && "Arraste sobre áreas sensíveis para ocultá-las com pixelação."}
          {tool === "crop" && "Arraste as bordas ou cantos para ajustar o recorte e clique em Aplicar."}
          {(tool === "select" || tool === "pen") && "Atalhos: Ctrl+Z desfazer · Delete excluir selecionado."}
        </p>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <div className="flex items-center rounded-lg border bg-background p-0.5">
            {(
              [
                { value: "image/png", label: "PNG" },
                { value: "image/jpeg", label: "JPG" },
                { value: "image/webp", label: "WebP" },
              ] as const
            ).map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setExportFormat(f.value)}
                className={cn(
                  "px-2 py-1 rounded-md text-xs font-medium transition-colors",
                  exportFormat === f.value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={copyToClipboard}
            disabled={!img || exporting}
          >
            <Copy size={15} /> Copiar
          </Button>
          <Button
            size="sm"
            className="gap-1.5"
            onClick={downloadImage}
            disabled={!img || exporting}
          >
            <Download size={15} /> Baixar
          </Button>
        </div>
      </div>
    </div>
  );
}
