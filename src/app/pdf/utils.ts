import { PDFDocument, type PDFImage } from "pdf-lib";

export const ACCEPTED =
  "application/pdf,.pdf,image/jpeg,image/png,image/webp,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.bmp";

export function isPdf(f: File) {
  return f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");
}

export function isImage(f: File) {
  return f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name);
}

export function fmt(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1048576).toFixed(2)} MB`;
}

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

export function getPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

export async function canvasToObjectUrl(
  canvas: HTMLCanvasElement,
  quality = 0.78,
): Promise<string> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(URL.createObjectURL(blob));
        } else {
          resolve(canvas.toDataURL("image/jpeg", quality));
        }
        canvas.width = 0;
        canvas.height = 0;
      },
      "image/jpeg",
      quality,
    );
  });
}

export async function renderPdfPageThumb(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  page: any,
  maxPx = 260,
  quality = 0.78,
): Promise<string> {
  const baseVp = page.getViewport({ scale: 1 });
  const maxDim = Math.max(baseVp.width, baseVp.height, 1);
  const scale = Math.min(1.5, maxPx / maxDim);
  const vp = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(vp.width));
  canvas.height = Math.max(1, Math.floor(vp.height));
  await page.render({ canvasContext: canvas.getContext("2d")!, viewport: vp }).promise;
  page.cleanup?.();
  return canvasToObjectUrl(canvas, quality);
}

// ─── Concurrency queue & WeakMap caches for PDF covers and page thumbnails ────

const MAX_CONCURRENT_COVERS = 3;
let activeCoverTasks = 0;
const coverQueue: Array<() => void> = [];

function runWithCoverLimit<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const start = () => {
      activeCoverTasks++;
      fn()
        .then(resolve, reject)
        .finally(() => {
          activeCoverTasks--;
          const next = coverQueue.shift();
          if (next) next();
        });
    };
    if (activeCoverTasks < MAX_CONCURRENT_COVERS) {
      start();
    } else {
      coverQueue.push(start);
    }
  });
}

export interface PdfCoverInfo {
  thumbnail: string;
  pageCount: number;
}

const coverCache = new WeakMap<File, Promise<PdfCoverInfo>>();
const pageThumbCache = new WeakMap<File, Map<number, string>>();

export function getPageThumbCache(file: File): Map<number, string> {
  let map = pageThumbCache.get(file);
  if (!map) {
    map = new Map<number, string>();
    pageThumbCache.set(file, map);
  }
  return map;
}

export function getPdfCoverInfo(file: File, maxPx = 160): Promise<PdfCoverInfo> {
  const cached = coverCache.get(file);
  if (cached) return cached;

  const promise = runWithCoverLimit(async () => {
    const pdfjs = await getPdfjs();
    const bytes = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;
    try {
      const pageCount = doc.numPages;
      const page = await doc.getPage(1);
      const thumbnail = await renderPdfPageThumb(page, maxPx, 0.78);
      getPageThumbCache(file).set(1, thumbnail);
      return { thumbnail, pageCount };
    } finally {
      await doc.destroy();
    }
  });

  coverCache.set(file, promise);
  return promise;
}

export async function renderPage(file: File, pageNum: number, scale: number): Promise<string> {
  if (pageNum === 1) {
    const info = await getPdfCoverInfo(file, Math.round(600 * scale));
    return info.thumbnail;
  }
  const pdfjs = await getPdfjs();
  const bytes = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;
  try {
    const page = await doc.getPage(pageNum);
    return await renderPdfPageThumb(page, Math.round(600 * scale), 0.8);
  } finally {
    await doc.destroy();
  }
}

export async function toPng(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new globalThis.Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext("2d")!.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      c.toBlob(
        (blob) => (blob ? blob.arrayBuffer().then(resolve).catch(reject) : reject(new Error("blob"))),
        "image/png",
      );
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("load")); };
    img.src = url;
  });
}

export async function addImagePage(doc: PDFDocument, file: File) {
  let emb: PDFImage;
  if (file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name)) {
    emb = await doc.embedJpg(await file.arrayBuffer());
  } else {
    emb = await doc.embedPng(await toPng(file));
  }
  const page = doc.addPage([emb.width, emb.height]);
  page.drawImage(emb, { x: 0, y: 0, width: emb.width, height: emb.height });
}

/**
 * Fraction (0-1) of interior pixels in the canvas whose color differs from the
 * estimated page background by more than `delta`.
 *
 * Background is estimated via the median of a grid of interior samples (rather
 * than the 4 extreme corners, where a single dark scanner border pixel would
 * skew the average and make an entire blank page read as 100% ink). A thin 2%
 * outer margin is ignored so scanner edge shadows don't trigger false content.
 */
export function computeInkRatio(ctx: CanvasRenderingContext2D, w: number, h: number, delta = 18): number {
  if (w <= 0 || h <= 0) return 0;
  const { data } = ctx.getImageData(0, 0, w, h);

  const marginX = Math.floor(w * 0.02);
  const marginY = Math.floor(h * 0.02);
  const x0 = marginX;
  const y0 = marginY;
  const x1 = Math.max(x0 + 1, w - marginX);
  const y1 = Math.max(y0 + 1, h - marginY);

  // Sample a 16x16 grid inside the page to estimate background via median RGB
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const stepX = Math.max(1, Math.floor((x1 - x0) / 16));
  const stepY = Math.max(1, Math.floor((y1 - y0) / 16));
  for (let y = y0; y < y1; y += stepY) {
    for (let x = x0; x < x1; x += stepX) {
      const idx = (y * w + x) * 4;
      rs.push(data[idx]);
      gs.push(data[idx + 1]);
      bs.push(data[idx + 2]);
    }
  }
  rs.sort((a, b) => a - b);
  gs.sort((a, b) => a - b);
  bs.sort((a, b) => a - b);
  const mid = rs.length >> 1;
  const br = rs[mid] ?? 255;
  const bg = gs[mid] ?? 255;
  const bb = bs[mid] ?? 255;

  const deltaSq = delta * delta;
  let inkPixels = 0;
  const total = (x1 - x0) * (y1 - y0);
  for (let y = y0; y < y1; y++) {
    const rowOff = y * w;
    for (let x = x0; x < x1; x++) {
      const idx = (rowOff + x) * 4;
      const dr = data[idx] - br;
      const dg = data[idx + 1] - bg;
      const db = data[idx + 2] - bb;
      if (dr * dr + dg * dg + db * db > deltaSq) inkPixels++;
    }
  }
  return total > 0 ? inkPixels / total : 0;
}

export function makePdfFile(bytes: Uint8Array, name: string): File {
  return new File([bytes as BlobPart], name, { type: "application/pdf" });
}

export function triggerBytesDownload(bytes: Uint8Array, filename: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
  Object.assign(document.createElement("a"), { href: url, download: filename }).click();
  URL.revokeObjectURL(url);
}
