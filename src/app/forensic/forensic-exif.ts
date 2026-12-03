import type { ExifData, ImageAnalysis } from "./forensic-types";

// ─── EXIF via exifr ───────────────────────────────────────────────────────────

function fmtAperture(val: unknown): number | undefined {
  if (typeof val === "number") return Math.round(val * 10) / 10;
  return undefined;
}

function fmtShutter(val: unknown): string | undefined {
  if (typeof val === "number") {
    if (val >= 1) return `${val}s`;
    return `1/${Math.round(1 / val)}s`;
  }
  return undefined;
}

function fmtFlash(val: unknown): string | undefined {
  if (typeof val === "number") {
    const fired = (val & 0x1) !== 0;
    return fired ? "Disparou" : "Não disparou";
  }
  if (typeof val === "string") return val;
  return undefined;
}

function toDateStr(val: unknown): string | undefined {
  if (!val) return undefined;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "string") return val;
  return String(val);
}

export async function extractExif(file: File): Promise<ExifData> {
  const exifr = await import("exifr");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = await (exifr.parse as any)(file, {
    tiff: true,
    xmp: true,
    iptc: true,
    icc: true,
    jfif: false,
    ihdr: true,
    gps: true,
    thumbnail: true,
    mergeOutput: false,
  }).catch(() => null);

  if (!raw) return {};

  const exif = raw.exif ?? raw;
  const xmpBlock = raw.xmp;
  const iptcBlock = raw.iptc;
  const gpsBlock = raw.gps;
  const iccBlock = raw.icc;
  const ifdBlock = raw.ifd0 ?? raw.tiff ?? {};

  let thumbnail: string | undefined;
  try {
    const thumb = await exifr.thumbnail(file);
    if (thumb) {
      const blob = new Blob([thumb as BlobPart], { type: "image/jpeg" });
      thumbnail = await new Promise<string>((res) => {
        const reader = new FileReader();
        reader.onload = () => res(reader.result as string);
        reader.readAsDataURL(blob);
      });
    }
  } catch { /* thumbnail optional */ }

  const gps =
    gpsBlock &&
    typeof gpsBlock.latitude === "number" &&
    typeof gpsBlock.longitude === "number"
      ? {
          latitude: gpsBlock.latitude,
          longitude: gpsBlock.longitude,
          altitude: typeof gpsBlock.altitude === "number" ? gpsBlock.altitude : undefined,
        }
      : undefined;

  const iccProfile =
    typeof iccBlock?.ProfileDescription === "string"
      ? iccBlock.ProfileDescription
      : typeof iccBlock?.ColorSpaceData === "string"
        ? iccBlock.ColorSpaceData
        : undefined;

  return {
    make: ifdBlock.Make ?? exif?.Make,
    model: ifdBlock.Model ?? exif?.Model,
    lensModel: exif?.LensModel ?? exif?.LensMake,
    serialNumber: exif?.BodySerialNumber ?? exif?.CameraSerialNumber ?? ifdBlock.SerialNumber,
    iso: exif?.ISO,
    aperture: fmtAperture(exif?.FNumber),
    shutterSpeed: fmtShutter(exif?.ExposureTime),
    focalLength: typeof exif?.FocalLength === "number" ? Math.round(exif.FocalLength) : undefined,
    flash: fmtFlash(exif?.Flash),
    dateTimeOriginal: toDateStr(exif?.DateTimeOriginal),
    dateTimeDigitized: toDateStr(exif?.DateTimeDigitized),
    dateTime: toDateStr(ifdBlock.DateTime),
    offsetTimeOriginal: typeof exif?.OffsetTimeOriginal === "string" ? exif.OffsetTimeOriginal : undefined,
    width: exif?.ExifImageWidth ?? ifdBlock.ImageWidth,
    height: exif?.ExifImageHeight ?? ifdBlock.ImageLength,
    orientation: ifdBlock.Orientation ?? exif?.Orientation,
    xResolution: ifdBlock.XResolution,
    yResolution: ifdBlock.YResolution,
    colorSpace: exif?.ColorSpace === 1 ? "sRGB" : exif?.ColorSpace === 65535 ? "Uncalibrated" : undefined,
    iccProfile,
    software: ifdBlock.Software ?? exif?.Software,
    thumbnail,
    gps,
    xmp: xmpBlock && Object.keys(xmpBlock).length > 0 ? xmpBlock : undefined,
    iptc: iptcBlock && Object.keys(iptcBlock).length > 0 ? iptcBlock : undefined,
  };
}

// ─── Canvas-based image analysis ─────────────────────────────────────────────

function toHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("");
}

// Compute chi-squared LSB statistic on a single channel's 256-bin histogram
// from unscaled (1:1) native pixels. Under uniform LSB replacement, pairs
// (2k, 2k+1) equalize, driving chi2 abnormally LOW (close to 0), whereas
// natural images have unequal pairs (higher chi2). We compute the normalized
// p-like score: very low chi2 per active pair indicates LSB equalization.
function channelLsbChi2(hist: Uint32Array): { chi2: number; activePairs: number } {
  let chi2 = 0;
  let activePairs = 0;
  for (let k = 0; k < 128; k++) {
    const even = hist[k << 1];
    const odd = hist[(k << 1) + 1];
    const expected = (even + odd) / 2;
    if (expected >= 5) {
      activePairs++;
      chi2 += ((even - expected) ** 2 + (odd - expected) ** 2) / expected;
    }
  }
  return { chi2, activePairs };
}

export async function analyzeImage(file: File): Promise<ImageAnalysis> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const W = img.naturalWidth, H = img.naturalHeight;
        const scale = Math.min(1, 200 / Math.max(W, H));
        const cw = Math.max(1, Math.round(W * scale));
        const ch = Math.max(1, Math.round(H * scale));

        const canvas = document.createElement("canvas");
        canvas.width = cw; canvas.height = ch;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, cw, ch);
        const data = ctx.getImageData(0, 0, cw, ch).data;

        // Histograms (256 bins)
        const histR = new Array<number>(256).fill(0);
        const histG = new Array<number>(256).fill(0);
        const histB = new Array<number>(256).fill(0);
        for (let i = 0; i < data.length; i += 4) {
          histR[data[i]]++;
          histG[data[i + 1]]++;
          histB[data[i + 2]]++;
        }

        // RGB distribution (percentage)
        const total = cw * ch;
        let sumR = 0, sumG = 0, sumB = 0;
        for (let i = 0; i < data.length; i += 4) {
          sumR += data[i]; sumG += data[i + 1]; sumB += data[i + 2];
        }
        const rgbDistribution = {
          r: Math.round((sumR / (total * 255)) * 100),
          g: Math.round((sumG / (total * 255)) * 100),
          b: Math.round((sumB / (total * 255)) * 100),
        };

        // Dominant colors (32px quantization)
        const smallCanvas = document.createElement("canvas");
        smallCanvas.width = 32; smallCanvas.height = 32;
        const sCtx = smallCanvas.getContext("2d")!;
        sCtx.drawImage(img, 0, 0, 32, 32);
        const sData = sCtx.getImageData(0, 0, 32, 32).data;
        const colorMap = new Map<string, number>();
        for (let i = 0; i < sData.length; i += 4) {
          const r = sData[i] & 0xf8;
          const g = sData[i + 1] & 0xf8;
          const b = sData[i + 2] & 0xf8;
          const key = toHex(r, g, b);
          colorMap.set(key, (colorMap.get(key) ?? 0) + 1);
        }
        const dominantColors = [...colorMap.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .map(([color]) => color);

        // Native 1:1 crop (up to 512x512) for accurate LSB steganography analysis
        // without bilinear resampling destroying real LSBs.
        const sampleW = Math.min(W, 512);
        const sampleH = Math.min(H, 512);
        const sx = Math.floor((W - sampleW) / 2);
        const sy = Math.floor((H - sampleH) / 2);
        const lsbCanvas = document.createElement("canvas");
        lsbCanvas.width = sampleW;
        lsbCanvas.height = sampleH;
        const lsbCtx = lsbCanvas.getContext("2d")!;
        lsbCtx.imageSmoothingEnabled = false;
        lsbCtx.drawImage(img, sx, sy, sampleW, sampleH, 0, 0, sampleW, sampleH);
        const lsbData = lsbCtx.getImageData(0, 0, sampleW, sampleH).data;

        const natR = new Uint32Array(256);
        const natG = new Uint32Array(256);
        const natB = new Uint32Array(256);
        for (let i = 0; i < lsbData.length; i += 4) {
          natR[lsbData[i]]++;
          natG[lsbData[i + 1]]++;
          natB[lsbData[i + 2]]++;
        }

        const cR = channelLsbChi2(natR);
        const cG = channelLsbChi2(natG);
        const cB = channelLsbChi2(natB);
        const totalPairs = cR.activePairs + cG.activePairs + cB.activePairs;

        // Chi2 / df (reduced chi-squared):
        // Random LSB embedding equalizes adjacent pairs => reduced chi2 near ~1.0 or lower,
        // whereas natural unembedded images typically have reduced chi2 > 2.5 due to smooth gradients.
        // For lossy JPEG, DCT quantization also creates non-uniform pairs, so very low reduced chi2
        // across a rich palette (totalPairs >= 60) is the classic LSB replacement signature.
        let steganography: ImageAnalysis["steganography"] = "unlikely";
        if (totalPairs >= 60) {
          const reducedChi2 = (cR.chi2 + cG.chi2 + cB.chi2) / totalPairs;
          if (reducedChi2 < 1.15) steganography = "suspicious";
          else if (reducedChi2 < 1.65) steganography = "inconclusive";
        }

        URL.revokeObjectURL(url);
        resolve({
          width: W,
          height: H,
          dominantColors,
          rgbDistribution,
          histogram: { r: histR, g: histG, b: histB },
          steganography,
        });
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Image load failed")); };
    img.src = url;
  });
}
