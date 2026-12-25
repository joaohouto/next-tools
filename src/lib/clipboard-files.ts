const SYNTHETIC_CLIPBOARD_IMAGE_RE =
  /^$|^image\.(png|jpe?g|webp|gif|bmp|tiff?|avif)$/i;

const MIME_PREFERENCE = [
  "image/png",
  "image/webp",
  "image/jpeg",
  "image/gif",
  "image/bmp",
];

function isSyntheticClipboardImage(file: File, now: number): boolean {
  if (!file.type.startsWith("image/")) return false;
  if (!SYNTHETIC_CLIPBOARD_IMAGE_RE.test(file.name)) return false;
  // Browsers stamp synthetic clipboard File objects created by DataTransferItem.getAsFile()
  // with Date.now() (or 0 in some engines), whereas real files copied from disk keep their mtime.
  return file.lastModified === 0 || Math.abs(now - file.lastModified) < 2000;
}

/**
 * Extracts files from a ClipboardEvent while preventing common duplicate-paste bugs:
 * - Exact duplicate entries in `clipboardData.items`
 * - OS-generated synthetic `image.png` previews/icons attached alongside a copied file (e.g. PDF/JPG)
 * - Multiple MIME representations (e.g. `image/png` + `image/jpeg`) of a single copied image
 */
export function getClipboardFiles(
  e: ClipboardEvent,
  accept?: (file: File) => boolean,
): File[] {
  const data = e.clipboardData;
  if (!data) return [];

  const raw: File[] = [];
  for (const item of Array.from(data.items ?? [])) {
    if (item.kind === "file") {
      const file = item.getAsFile();
      if (file) raw.push(file);
    }
  }

  if (raw.length === 0 && data.files?.length) {
    raw.push(...Array.from(data.files));
  }

  const filtered = accept ? raw.filter(accept) : raw;
  if (filtered.length <= 1) return filtered;

  // 1. Deduplicate exact duplicate entries
  const seen = new Set<string>();
  const deduped: File[] = [];
  for (const f of filtered) {
    const key = `${f.name}|${f.size}|${f.type}|${f.lastModified}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(f);
  }
  if (deduped.length <= 1) return deduped;

  // 2. Separate real files from synthetic browser-generated clipboard image blobs
  const now = Date.now();
  const realFiles: File[] = [];
  const syntheticImages: File[] = [];

  for (const f of deduped) {
    if (isSyntheticClipboardImage(f, now)) {
      syntheticImages.push(f);
    } else {
      realFiles.push(f);
    }
  }

  // Real file(s) copied from file manager + OS preview/icon image -> keep only the real file(s)
  if (realFiles.length > 0) {
    return realFiles;
  }

  // Multiple MIME representations of the same clipboard image -> keep only the best single one
  if (syntheticImages.length > 1) {
    syntheticImages.sort((a, b) => {
      const ia = MIME_PREFERENCE.indexOf(a.type);
      const ib = MIME_PREFERENCE.indexOf(b.type);
      const ra = ia === -1 ? MIME_PREFERENCE.length : ia;
      const rb = ib === -1 ? MIME_PREFERENCE.length : ib;
      return ra - rb;
    });
    return [syntheticImages[0]];
  }

  return deduped;
}
