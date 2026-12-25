import { NextRequest, NextResponse } from "next/server";
import {
  WALLPAPER_CATEGORIES,
  type WallpaperCategory,
  type WallpaperItem,
} from "@/app/newtab/types";
import { pickCuratedWallpaper } from "@/app/newtab/wallpapers";

const VALID_CATEGORIES = new Set<WallpaperCategory>(
  WALLPAPER_CATEGORIES.map((c) => c.value),
);

const UTM = "utm_source=tools_joaocouto&utm_medium=referral";

interface UnsplashRandomResponse {
  id: string;
  urls?: {
    raw?: string;
    full?: string;
    regular?: string;
    small?: string;
  };
  links?: {
    html?: string;
  };
  user?: {
    name?: string;
    links?: {
      html?: string;
    };
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawCategory = (searchParams.get("category") ?? "all") as WallpaperCategory;
  const category: WallpaperCategory = VALID_CATEGORIES.has(rawCategory)
    ? rawCategory
    : "all";
  const excludeId = searchParams.get("exclude") ?? undefined;
  const mode = searchParams.get("mode") ?? "random";
  const seed = searchParams.get("seed") ?? undefined;

  const accessKey = process.env.UNSPLASH_ACCESS_KEY;

  if (accessKey) {
    try {
      const categoryMeta = WALLPAPER_CATEGORIES.find((c) => c.value === category);
      const query = categoryMeta?.query ?? "landscape scenic wallpaper";
      const apiUrl = new URL("https://api.unsplash.com/photos/random");
      apiUrl.searchParams.set("orientation", "landscape");
      apiUrl.searchParams.set("content_filter", "high");
      apiUrl.searchParams.set("query", query);

      const res = await fetch(apiUrl.toString(), {
        headers: {
          Authorization: `Client-ID ${accessKey}`,
          "Accept-Version": "v1",
        },
        // Cache daily fetches briefly on the edge/server; random fetches stay fresh
        next: mode === "daily" ? { revalidate: 3600 } : { revalidate: 0 },
      });

      if (res.ok) {
        const data = (await res.json()) as UnsplashRandomResponse;
        const baseRaw = data.urls?.raw;
        const imageUrl = baseRaw
          ? `${baseRaw}&auto=format&fit=crop&w=2400&q=85`
          : data.urls?.full ?? data.urls?.regular;

        if (imageUrl) {
          const authorBase = data.user?.links?.html ?? "https://unsplash.com";
          const photoBase = data.links?.html ?? "https://unsplash.com";
          const item: WallpaperItem = {
            id: `unsplash-${data.id}`,
            url: imageUrl,
            thumbUrl: data.urls?.small ?? imageUrl,
            authorName: data.user?.name ?? "Unsplash",
            authorUrl: `${authorBase}${authorBase.includes("?") ? "&" : "?"}${UTM}`,
            unsplashUrl: `${photoBase}${photoBase.includes("?") ? "&" : "?"}${UTM}`,
            category: category === "all" ? "nature" : category,
            source: "unsplash",
          };
          return NextResponse.json(item, {
            headers: { "Cache-Control": "no-store" },
          });
        }
      }
    } catch {
      // Fall back to curated Unsplash collection if Unsplash API fails or rate-limits
    }
  }

  const curated = pickCuratedWallpaper(category, {
    excludeId,
    dailySeed: mode === "daily" ? seed : undefined,
  });

  return NextResponse.json(curated, {
    headers: { "Cache-Control": "no-store" },
  });
}
