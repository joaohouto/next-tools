import type { WallpaperCategory, WallpaperItem } from "./types";

const UTM = "utm_source=tools_joaocouto&utm_medium=referral";

function unsplashPhoto(
  id: string,
  photoPath: string,
  authorName: string,
  authorHandle: string,
  category: WallpaperItem["category"],
): WallpaperItem {
  return {
    id,
    url: `https://images.unsplash.com/${photoPath}?auto=format&fit=crop&w=2400&q=85`,
    thumbUrl: `https://images.unsplash.com/${photoPath}?auto=format&fit=crop&w=600&q=70`,
    authorName,
    authorUrl: `https://unsplash.com/@${authorHandle}?${UTM}`,
    unsplashUrl: `https://unsplash.com/?${UTM}`,
    category,
    source: "curated",
  };
}

export const CURATED_WALLPAPERS: WallpaperItem[] = [
  // Natureza
  unsplashPhoto(
    "curated-nature-1",
    "photo-1707430393809-784967fe6fee",
    "Unsplash",
    "unsplash",
    "nature",
  ),
  unsplashPhoto(
    "curated-nature-2",
    "photo-1506744038136-46273834b3fb",
    "Bailey Zindel",
    "baileyzindel",
    "nature",
  ),
  unsplashPhoto(
    "curated-nature-3",
    "photo-1470071459604-3b5ec3a7fe05",
    "Lukasz Szmigiel",
    "szmigieldesign",
    "nature",
  ),
  unsplashPhoto(
    "curated-nature-4",
    "photo-1469474968028-56623f02e42e",
    "David Marcu",
    "davidmarcu",
    "nature",
  ),
  unsplashPhoto(
    "curated-nature-5",
    "photo-1501785888041-af3ef285b470",
    "Pietro De Grandi",
    "peter_mc_greats",
    "nature",
  ),
  unsplashPhoto(
    "curated-nature-6",
    "photo-1464822759023-fed622ff2c3b",
    "Kalen Emsley",
    "kalenemsley",
    "nature",
  ),

  // Arquitetura
  unsplashPhoto(
    "curated-arch-1",
    "photo-1486406146926-c627a92ad1ab",
    "Sean Pollock",
    "seanpollock",
    "architecture",
  ),
  unsplashPhoto(
    "curated-arch-2",
    "photo-1513694203232-719a280e022f",
    "R Architecture",
    "rarchitecture_melbourne",
    "architecture",
  ),
  unsplashPhoto(
    "curated-arch-3",
    "photo-1479839672679-a46483c0e7c8",
    "Lance Anderson",
    "lanceanderson",
    "architecture",
  ),
  unsplashPhoto(
    "curated-arch-4",
    "photo-1511818966892-d7d671e672a2",
    "Joel Filipe",
    "joelfilip",
    "architecture",
  ),
  unsplashPhoto(
    "curated-arch-5",
    "photo-1449824913935-59a10b8d2000",
    "Matteo Catanese",
    "matteocatanese",
    "architecture",
  ),

  // Minimalista
  unsplashPhoto(
    "curated-min-1",
    "photo-1507525428034-b723cf961d3e",
    "Sean Oulashin",
    "oulashin",
    "minimal",
  ),
  unsplashPhoto(
    "curated-min-2",
    "photo-1509316975850-ff9c5deb0cd9",
    "Paul Earle",
    "paulearlephotography",
    "minimal",
  ),
  unsplashPhoto(
    "curated-min-3",
    "photo-1494500764479-0c8f2919a3d8",
    "Ken Cheung",
    "kencheungphoto",
    "minimal",
  ),
  unsplashPhoto(
    "curated-min-4",
    "photo-1518837695005-2083093ee35b",
    "Matt Hardy",
    "matthardy",
    "minimal",
  ),
  unsplashPhoto(
    "curated-min-5",
    "photo-1477346611705-65d1883cee1e",
    "John Towner",
    "heytowner",
    "minimal",
  ),

  // Noturno
  unsplashPhoto(
    "curated-night-1",
    "photo-1519681393784-d120267933ba",
    "Benjamin Voros",
    "vorosbenisop",
    "night",
  ),
  unsplashPhoto(
    "curated-night-2",
    "photo-1475274047050-1d0c0975c63e",
    "Bryan Goff",
    "bryangoffphoto",
    "night",
  ),
  unsplashPhoto(
    "curated-night-3",
    "photo-1419242902214-272b3f66ee7a",
    "Vincentiu Solomon",
    "vincentiu",
    "night",
  ),
  unsplashPhoto(
    "curated-night-4",
    "photo-1505506874110-6a7a69069a08",
    "Casey Horner",
    "mischievous_penguins",
    "night",
  ),
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function pickCuratedWallpaper(
  category: WallpaperCategory = "all",
  options?: { excludeId?: string; dailySeed?: string },
): WallpaperItem {
  const pool =
    category === "all"
      ? CURATED_WALLPAPERS
      : CURATED_WALLPAPERS.filter((w) => w.category === category);

  const candidates = pool.length > 0 ? pool : CURATED_WALLPAPERS;

  if (options?.dailySeed) {
    const idx = hashString(`${options.dailySeed}:${category}`) % candidates.length;
    return candidates[idx];
  }

  const filtered =
    options?.excludeId && candidates.length > 1
      ? candidates.filter((w) => w.id !== options.excludeId)
      : candidates;

  const idx = Math.floor(Math.random() * filtered.length);
  return filtered[idx];
}
