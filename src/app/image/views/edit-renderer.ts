import type {
  Annotation,
  ExportFormat,
  HandleId,
  LineAnnotation,
  PixelateAnnotation,
  Point,
  RectBox,
  ShapeAnnotation,
  StepAnnotation,
  StrokeAnnotation,
  TextAnnotation,
} from "./edit-types";

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  return [239, 68, 68];
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getContrastColor(hex: string): string {
  const [r, g, b] = parseHexRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#111827" : "#FFFFFF";
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function normalizeRect(x: number, y: number, width: number, height: number): RectBox {
  return {
    x: width < 0 ? x + width : x,
    y: height < 0 ? y + height : y,
    width: Math.abs(width),
    height: Math.abs(height),
  };
}

export function measureTextBox(
  ctx: CanvasRenderingContext2D,
  ann: TextAnnotation,
): RectBox {
  const lines = (ann.text || " ").split("\n");
  ctx.save();
  ctx.font = `600 ${ann.fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  let maxW = 0;
  for (const line of lines) {
    maxW = Math.max(maxW, ctx.measureText(line || " ").width);
  }
  ctx.restore();
  const lineHeight = ann.fontSize * 1.25;
  const padX = ann.background === "pill" ? ann.fontSize * 0.42 : ann.fontSize * 0.15;
  const padY = ann.background === "pill" ? ann.fontSize * 0.24 : ann.fontSize * 0.1;
  return {
    x: ann.x - padX,
    y: ann.y - padY,
    width: Math.max(maxW + padX * 2, ann.fontSize),
    height: lines.length * lineHeight + padY * 2,
  };
}

function drawStrokeAnnotation(ctx: CanvasRenderingContext2D, ann: StrokeAnnotation) {
  if (ann.points.length === 0) return;
  ctx.save();
  ctx.globalAlpha = ann.opacity;
  ctx.strokeStyle = ann.color;
  ctx.lineWidth = ann.strokeWidth;
  ctx.lineJoin = "round";
  ctx.lineCap = ann.type === "highlighter" ? "butt" : "round";

  ctx.beginPath();
  if (ann.points.length === 1) {
    const p = ann.points[0];
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 0.1, p.y + 0.1);
  } else {
    ctx.moveTo(ann.points[0].x, ann.points[0].y);
    for (let i = 1; i < ann.points.length; i++) {
      ctx.lineTo(ann.points[i].x, ann.points[i].y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawShapeAnnotation(ctx: CanvasRenderingContext2D, ann: ShapeAnnotation) {
  const box = normalizeRect(ann.x, ann.y, ann.width, ann.height);
  if (box.width < 1 && box.height < 1) return;

  ctx.save();
  ctx.strokeStyle = ann.color;
  ctx.lineWidth = ann.strokeWidth;
  ctx.lineJoin = "round";

  if (ann.type === "rect") {
    const radius = Math.min(8, box.width * 0.1, box.height * 0.1);
    drawRoundedRectPath(ctx, box.x, box.y, box.width, box.height, radius);
  } else {
    ctx.beginPath();
    ctx.ellipse(
      box.x + box.width / 2,
      box.y + box.height / 2,
      Math.max(1, box.width / 2),
      Math.max(1, box.height / 2),
      0,
      0,
      Math.PI * 2,
    );
  }

  if (ann.fillMode === "soft") {
    ctx.fillStyle = hexToRgba(ann.color, 0.22);
    ctx.fill();
  } else if (ann.fillMode === "solid") {
    ctx.fillStyle = ann.color;
    ctx.fill();
  }

  if (ann.strokeWidth > 0) {
    ctx.stroke();
  }
  ctx.restore();
}

function drawLineAnnotation(ctx: CanvasRenderingContext2D, ann: LineAnnotation) {
  ctx.save();
  ctx.strokeStyle = ann.color;
  ctx.fillStyle = ann.color;
  ctx.lineWidth = ann.strokeWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const dx = ann.x2 - ann.x1;
  const dy = ann.y2 - ann.y1;
  const len = Math.hypot(dx, dy);

  if (ann.type === "arrow" && len > 2) {
    const angle = Math.atan2(dy, dx);
    const headLen = Math.min(len * 0.55, Math.max(ann.strokeWidth * 3.8, 14));
    const headAngle = Math.PI / 6.5;

    // Shorten shaft slightly so the tip stays crisp
    const shaftEndX = ann.x2 - Math.cos(angle) * (headLen * 0.65);
    const shaftEndY = ann.y2 - Math.sin(angle) * (headLen * 0.65);

    ctx.beginPath();
    ctx.moveTo(ann.x1, ann.y1);
    ctx.lineTo(shaftEndX, shaftEndY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(ann.x2, ann.y2);
    ctx.lineTo(
      ann.x2 - headLen * Math.cos(angle - headAngle),
      ann.y2 - headLen * Math.sin(angle - headAngle),
    );
    ctx.lineTo(
      ann.x2 - headLen * Math.cos(angle + headAngle),
      ann.y2 - headLen * Math.sin(angle + headAngle),
    );
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(ann.x1, ann.y1);
    ctx.lineTo(ann.x2, ann.y2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTextAnnotation(ctx: CanvasRenderingContext2D, ann: TextAnnotation) {
  if (!ann.text) return;
  const lines = ann.text.split("\n");
  const lineHeight = ann.fontSize * 1.25;
  const box = measureTextBox(ctx, ann);

  ctx.save();
  ctx.font = `600 ${ann.fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textBaseline = "top";

  if (ann.background === "pill") {
    const radius = Math.min(ann.fontSize * 0.35, 16);
    drawRoundedRectPath(ctx, box.x, box.y, box.width, box.height, radius);
    ctx.fillStyle = ann.color;
    ctx.fill();
    ctx.fillStyle = getContrastColor(ann.color);
  } else {
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = Math.max(2, ann.fontSize * 0.14);
    ctx.shadowOffsetY = Math.max(1, ann.fontSize * 0.05);
    ctx.fillStyle = ann.color;
  }

  lines.forEach((line, idx) => {
    ctx.fillText(line, ann.x, ann.y + idx * lineHeight);
  });
  ctx.restore();
}

function drawStepAnnotation(ctx: CanvasRenderingContext2D, ann: StepAnnotation) {
  const r = Math.max(8, ann.radius);
  const label = String(ann.number);
  const fontSize = Math.round(label.length >= 2 ? r * 0.96 : r * 1.15);

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
  ctx.shadowBlur = Math.max(4, r * 0.35);
  ctx.shadowOffsetY = Math.max(1, r * 0.1);

  ctx.beginPath();
  ctx.arc(ann.x, ann.y, r, 0, Math.PI * 2);
  ctx.fillStyle = ann.color;
  ctx.fill();

  // Crisp outer ring for contrast on any background
  ctx.shadowColor = "transparent";
  ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();

  ctx.font = `700 ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = getContrastColor(ann.color);
  ctx.fillText(label, ann.x, ann.y + fontSize * 0.04);
  ctx.restore();
}

function drawPixelateAnnotation(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  ann: PixelateAnnotation,
) {
  const box = normalizeRect(ann.x, ann.y, ann.width, ann.height);
  const x = Math.max(0, Math.floor(box.x));
  const y = Math.max(0, Math.floor(box.y));
  const maxW = image.naturalWidth - x;
  const maxH = image.naturalHeight - y;
  const w = Math.min(Math.ceil(box.width), maxW);
  const h = Math.min(Math.ceil(box.height), maxH);
  if (w < 2 || h < 2) return;

  const block = Math.max(4, Math.round(ann.blockSize));
  const smallW = Math.max(1, Math.round(w / block));
  const smallH = Math.max(1, Math.round(h / block));

  const temp = document.createElement("canvas");
  temp.width = smallW;
  temp.height = smallH;
  const tctx = temp.getContext("2d");
  if (!tctx) return;

  tctx.imageSmoothingEnabled = true;
  tctx.drawImage(image, x, y, w, h, 0, 0, smallW, smallH);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(temp, 0, 0, smallW, smallH, x, y, w, h);
  ctx.restore();
}

export function getAnnotationBounds(
  ctx: CanvasRenderingContext2D,
  ann: Annotation,
): RectBox {
  switch (ann.type) {
    case "rect":
    case "ellipse":
    case "pixelate":
      return normalizeRect(ann.x, ann.y, ann.width, ann.height);
    case "arrow":
    case "line": {
      const minX = Math.min(ann.x1, ann.x2);
      const minY = Math.min(ann.y1, ann.y2);
      return {
        x: minX,
        y: minY,
        width: Math.abs(ann.x2 - ann.x1),
        height: Math.abs(ann.y2 - ann.y1),
      };
    }
    case "highlighter":
    case "pen": {
      if (ann.points.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of ann.points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      const pad = ann.strokeWidth / 2;
      return {
        x: minX - pad,
        y: minY - pad,
        width: maxX - minX + pad * 2,
        height: maxY - minY + pad * 2,
      };
    }
    case "text":
      return measureTextBox(ctx, ann);
    case "step":
      return {
        x: ann.x - ann.radius,
        y: ann.y - ann.radius,
        width: ann.radius * 2,
        height: ann.radius * 2,
      };
  }
}

export function getAnnotationHandles(ann: Annotation): { id: HandleId; x: number; y: number }[] {
  if (ann.type === "rect" || ann.type === "ellipse" || ann.type === "pixelate") {
    const b = normalizeRect(ann.x, ann.y, ann.width, ann.height);
    return [
      { id: "nw", x: b.x, y: b.y },
      { id: "ne", x: b.x + b.width, y: b.y },
      { id: "sw", x: b.x, y: b.y + b.height },
      { id: "se", x: b.x + b.width, y: b.y + b.height },
    ];
  }
  if (ann.type === "arrow" || ann.type === "line") {
    return [
      { id: "start", x: ann.x1, y: ann.y1 },
      { id: "end", x: ann.x2, y: ann.y2 },
    ];
  }
  return [];
}

function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  ann: Annotation,
  displayScale: number,
) {
  const inv = Math.max(0.5, displayScale);
  const pad = 6 * inv;
  const bounds = getAnnotationBounds(ctx, ann);

  ctx.save();
  ctx.strokeStyle = "#2563EB";
  ctx.lineWidth = 1.5 * inv;
  ctx.setLineDash([5 * inv, 4 * inv]);
  ctx.strokeRect(
    bounds.x - pad,
    bounds.y - pad,
    bounds.width + pad * 2,
    bounds.height + pad * 2,
  );
  ctx.setLineDash([]);

  const handles = getAnnotationHandles(ann);
  const r = 5 * inv;
  for (const h of handles) {
    ctx.beginPath();
    ctx.arc(h.x, h.y, r, 0, Math.PI * 2);
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 2 * inv;
    ctx.strokeStyle = "#2563EB";
    ctx.stroke();
  }
  ctx.restore();
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  annotations: Annotation[],
  selectedId: string | null,
  displayScale = 1,
) {
  ctx.clearRect(0, 0, image.naturalWidth, image.naturalHeight);
  ctx.drawImage(image, 0, 0, image.naturalWidth, image.naturalHeight);

  // Draw pixelate regions first so annotations drawn on top remain crisp
  for (const ann of annotations) {
    if (ann.type === "pixelate") {
      drawPixelateAnnotation(ctx, image, ann);
    }
  }

  for (const ann of annotations) {
    switch (ann.type) {
      case "pixelate":
        break;
      case "highlighter":
      case "pen":
        drawStrokeAnnotation(ctx, ann);
        break;
      case "rect":
      case "ellipse":
        drawShapeAnnotation(ctx, ann);
        break;
      case "arrow":
      case "line":
        drawLineAnnotation(ctx, ann);
        break;
      case "text":
        drawTextAnnotation(ctx, ann);
        break;
      case "step":
        drawStepAnnotation(ctx, ann);
        break;
    }
  }

  if (selectedId) {
    const selected = annotations.find((a) => a.id === selectedId);
    if (selected) {
      drawSelectionOverlay(ctx, selected, displayScale);
    }
  }
}

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function hitTestHandle(
  ann: Annotation,
  point: Point,
  displayScale: number,
): HandleId | null {
  const radius = Math.max(10 * displayScale, 10);
  for (const h of getAnnotationHandles(ann)) {
    if (Math.hypot(point.x - h.x, point.y - h.y) <= radius) {
      return h.id;
    }
  }
  return null;
}

export function hitTestAnnotation(
  ctx: CanvasRenderingContext2D,
  annotations: Annotation[],
  point: Point,
  displayScale: number,
): Annotation | null {
  const tolerance = Math.max(8 * displayScale, 8);

  for (let i = annotations.length - 1; i >= 0; i--) {
    const ann = annotations[i];
    switch (ann.type) {
      case "rect":
      case "pixelate": {
        const b = normalizeRect(ann.x, ann.y, ann.width, ann.height);
        const inside =
          point.x >= b.x - tolerance &&
          point.x <= b.x + b.width + tolerance &&
          point.y >= b.y - tolerance &&
          point.y <= b.y + b.height + tolerance;
        if (!inside) break;

        if (ann.type === "pixelate" || ann.fillMode !== "none") {
          return ann;
        }
        const edgeTol = Math.max(tolerance, ann.strokeWidth / 2 + 4 * displayScale);
        const nearLeft = Math.abs(point.x - b.x) <= edgeTol;
        const nearRight = Math.abs(point.x - (b.x + b.width)) <= edgeTol;
        const nearTop = Math.abs(point.y - b.y) <= edgeTol;
        const nearBottom = Math.abs(point.y - (b.y + b.height)) <= edgeTol;
        if (nearLeft || nearRight || nearTop || nearBottom) return ann;
        break;
      }
      case "ellipse": {
        const b = normalizeRect(ann.x, ann.y, ann.width, ann.height);
        const rx = Math.max(1, b.width / 2);
        const ry = Math.max(1, b.height / 2);
        const cx = b.x + rx;
        const cy = b.y + ry;
        const nx = (point.x - cx) / rx;
        const ny = (point.y - cy) / ry;
        const normDist = Math.hypot(nx, ny);
        if (ann.fillMode !== "none") {
          if (normDist <= 1 + tolerance / Math.min(rx, ry)) return ann;
        } else {
          const edgeTol = Math.max(tolerance, ann.strokeWidth / 2 + 4 * displayScale);
          const minR = Math.max(1, Math.min(rx, ry));
          if (Math.abs(normDist - 1) <= edgeTol / minR) return ann;
        }
        break;
      }
      case "arrow":
      case "line": {
        const edgeTol = Math.max(tolerance, ann.strokeWidth / 2 + 6 * displayScale);
        if (
          distToSegment(point, { x: ann.x1, y: ann.y1 }, { x: ann.x2, y: ann.y2 }) <=
          edgeTol
        ) {
          return ann;
        }
        break;
      }
      case "highlighter":
      case "pen": {
        const edgeTol = Math.max(tolerance, ann.strokeWidth / 2 + 4 * displayScale);
        if (ann.points.length === 1) {
          if (Math.hypot(point.x - ann.points[0].x, point.y - ann.points[0].y) <= edgeTol) {
            return ann;
          }
        } else {
          for (let j = 1; j < ann.points.length; j++) {
            if (distToSegment(point, ann.points[j - 1], ann.points[j]) <= edgeTol) {
              return ann;
            }
          }
        }
        break;
      }
      case "text": {
        const b = measureTextBox(ctx, ann);
        if (
          point.x >= b.x - tolerance &&
          point.x <= b.x + b.width + tolerance &&
          point.y >= b.y - tolerance &&
          point.y <= b.y + b.height + tolerance
        ) {
          return ann;
        }
        break;
      }
      case "step": {
        if (Math.hypot(point.x - ann.x, point.y - ann.y) <= ann.radius + tolerance) {
          return ann;
        }
        break;
      }
    }
  }
  return null;
}

export function translateAnnotation(ann: Annotation, dx: number, dy: number): Annotation {
  switch (ann.type) {
    case "rect":
    case "ellipse":
    case "pixelate":
    case "text":
    case "step":
      return { ...ann, x: ann.x + dx, y: ann.y + dy };
    case "arrow":
    case "line":
      return {
        ...ann,
        x1: ann.x1 + dx,
        y1: ann.y1 + dy,
        x2: ann.x2 + dx,
        y2: ann.y2 + dy,
      };
    case "highlighter":
    case "pen":
      return {
        ...ann,
        points: ann.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
      };
  }
}

export function resizeAnnotationByHandle(
  ann: Annotation,
  handle: HandleId,
  point: Point,
): Annotation {
  if (ann.type === "arrow" || ann.type === "line") {
    if (handle === "start") return { ...ann, x1: point.x, y1: point.y };
    if (handle === "end") return { ...ann, x2: point.x, y2: point.y };
    return ann;
  }
  if (ann.type === "rect" || ann.type === "ellipse" || ann.type === "pixelate") {
    const b = normalizeRect(ann.x, ann.y, ann.width, ann.height);
    let x1 = b.x;
    let y1 = b.y;
    let x2 = b.x + b.width;
    let y2 = b.y + b.height;

    if (handle === "nw") {
      x1 = point.x;
      y1 = point.y;
    } else if (handle === "ne") {
      x2 = point.x;
      y1 = point.y;
    } else if (handle === "sw") {
      x1 = point.x;
      y2 = point.y;
    } else if (handle === "se") {
      x2 = point.x;
      y2 = point.y;
    }

    const norm = normalizeRect(x1, y1, x2 - x1, y2 - y1);
    return { ...ann, x: norm.x, y: norm.y, width: norm.width, height: norm.height };
  }
  return ann;
}

export function cropImageAndShiftAnnotations(
  image: HTMLImageElement,
  annotations: Annotation[],
  crop: RectBox,
): { dataUrl: string; width: number; height: number; annotations: Annotation[] } {
  const x = Math.max(0, Math.round(crop.x));
  const y = Math.max(0, Math.round(crop.y));
  const w = Math.max(1, Math.min(Math.round(crop.width), image.naturalWidth - x));
  const h = Math.max(1, Math.min(Math.round(crop.height), image.naturalHeight - y));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, x, y, w, h, 0, 0, w, h);

  const shifted = annotations.map((ann) => translateAnnotation(ann, -x, -y));
  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: w,
    height: h,
    annotations: shifted,
  };
}

export function flattenAndTransform(
  image: HTMLImageElement,
  annotations: Annotation[],
  transform: "rotate-cw" | "flip-h",
): { dataUrl: string; width: number; height: number } {
  // First render full scene
  const src = document.createElement("canvas");
  src.width = image.naturalWidth;
  src.height = image.naturalHeight;
  renderScene(src.getContext("2d")!, image, annotations, null, 1);

  const dst = document.createElement("canvas");
  const dctx = dst.getContext("2d")!;

  if (transform === "rotate-cw") {
    dst.width = src.height;
    dst.height = src.width;
    dctx.translate(dst.width / 2, dst.height / 2);
    dctx.rotate(Math.PI / 2);
    dctx.drawImage(src, -src.width / 2, -src.height / 2);
  } else {
    dst.width = src.width;
    dst.height = src.height;
    dctx.translate(dst.width, 0);
    dctx.scale(-1, 1);
    dctx.drawImage(src, 0, 0);
  }

  return {
    dataUrl: dst.toDataURL("image/png"),
    width: dst.width,
    height: dst.height,
  };
}

export function exportSceneBlob(
  image: HTMLImageElement,
  annotations: Annotation[],
  format: ExportFormat,
  quality = 0.92,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d")!;

  if (format === "image/jpeg") {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  renderScene(ctx, image, annotations, null, 1);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Falha ao exportar imagem"));
        else resolve(blob);
      },
      format,
      format === "image/png" ? undefined : quality,
    );
  });
}
