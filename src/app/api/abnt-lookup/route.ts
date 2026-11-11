import { NextResponse } from "next/server";

function extractMetaContent(html: string, namesOrProps: string[]): string {
  for (const key of namesOrProps) {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Match <meta name="key" content="val"> or <meta property="key" content="val"> in either attribute order
    const re1 = new RegExp(
      `<meta[^>]+(?:name|property)=["']${escapedKey}["'][^>]+content=["']([^"']+)["'][^>]*>`,
      "i"
    );
    const m1 = html.match(re1);
    if (m1?.[1]) return decodeHtmlEntities(m1[1].trim());

    const re2 = new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${escapedKey}["'][^>]*>`,
      "i"
    );
    const m2 = html.match(re2);
    if (m2?.[1]) return decodeHtmlEntities(m2[1].trim());
  }
  return "";
}

function extractAllMetaContents(html: string, key: string): string[] {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const results: string[] = [];
  const re = new RegExp(
    `<meta[^>]+(?:(?:name|property)=["']${escapedKey}["'][^>]+content=["']([^"']+)["']|content=["']([^"']+)["'][^>]+(?:name|property)=["']${escapedKey}["'])[^>]*>`,
    "gi"
  );
  for (const m of html.matchAll(re)) {
    const val = (m[1] || m[2] || "").trim();
    if (val) results.push(decodeHtmlEntities(val));
  }
  return results;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get("url")?.trim() ?? "";

  if (!rawUrl) {
    return NextResponse.json({ error: "URL não informada" }, { status: 400 });
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(
      rawUrl.startsWith("http://") || rawUrl.startsWith("https://")
        ? rawUrl
        : `https://${rawUrl}`
    );
  } catch {
    return NextResponse.json({ error: "URL inválida" }, { status: 400 });
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    return NextResponse.json({ error: "Protocolo inválido" }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(parsedUrl.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; NextToolsAbntBot/1.0; +https://tools.joaocouto.com)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json(
        { error: `Não foi possível acessar a página (HTTP ${res.status})` },
        { status: 422 }
      );
    }

    const html = (await res.text()).slice(0, 180000);

    const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const titleTag = titleTagMatch
      ? decodeHtmlEntities(titleTagMatch[1].replace(/\s+/g, " ").trim())
      : "";

    const citationTitle = extractMetaContent(html, [
      "citation_title",
      "dc.title",
      "DC.title",
    ]);
    const ogTitle = extractMetaContent(html, ["og:title", "twitter:title"]);
    const siteName = extractMetaContent(html, [
      "og:site_name",
      "application-name",
    ]);
    const journalTitle = extractMetaContent(html, [
      "citation_journal_title",
      "prism.publicationName",
    ]);
    const citationAuthors = extractAllMetaContents(html, "citation_author");
    const singleAuthor = extractMetaContent(html, [
      "author",
      "article:author",
      "dc.creator",
      "DC.creator",
    ]);
    const publishedDate = extractMetaContent(html, [
      "citation_publication_date",
      "citation_date",
      "article:published_time",
      "datePublished",
      "pubdate",
      "date",
      "dc.date",
    ]);
    const volume = extractMetaContent(html, ["citation_volume"]);
    const issue = extractMetaContent(html, ["citation_issue"]);
    const firstPage = extractMetaContent(html, ["citation_firstpage"]);
    const lastPage = extractMetaContent(html, ["citation_lastpage"]);
    const doi = extractMetaContent(html, ["citation_doi", "dc.identifier"]);

    return NextResponse.json({
      url: parsedUrl.toString(),
      hostname: parsedUrl.hostname.replace(/^www\./i, ""),
      title: citationTitle || ogTitle || titleTag,
      siteName,
      journalTitle,
      authors:
        citationAuthors.length > 0
          ? citationAuthors
          : singleAuthor
            ? [singleAuthor]
            : [],
      publishedDate,
      volume,
      issue,
      pageRange:
        firstPage && lastPage
          ? `${firstPage}-${lastPage}`
          : firstPage || "",
      doi,
    });
  } catch {
    return NextResponse.json(
      { error: "Não foi possível extrair os metadados desta URL." },
      { status: 422 }
    );
  }
}
