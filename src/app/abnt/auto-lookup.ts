import { splitFullNameForAbnt } from "./abnt-formatter";
import {
  createEmptyAuthor,
  createEmptyFormData,
  type AuthorEntry,
  type ReferenceFormData,
} from "./types";

function getTodayBrDate(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function splitTitleAndSubtitle(raw: string): {
  title: string;
  subtitle: string;
} {
  const cleaned = raw.trim();
  const colonIdx = cleaned.indexOf(":");
  if (colonIdx > 0 && colonIdx < cleaned.length - 1) {
    return {
      title: cleaned.slice(0, colonIdx).trim(),
      subtitle: cleaned.slice(colonIdx + 1).trim(),
    };
  }
  return { title: cleaned, subtitle: "" };
}

function toAuthorEntries(names: string[]): AuthorEntry[] {
  const entries = names
    .map((n) => n.trim())
    .filter(Boolean)
    .map((fullName) => {
      const { firstName, lastName } = splitFullNameForAbnt(fullName);
      return {
        id: Math.random().toString(36).slice(2, 10),
        role: "author" as const,
        entityType: "person" as const,
        firstName,
        lastName,
      };
    });

  return entries.length > 0 ? entries : [createEmptyAuthor("author")];
}

/**
 * Detecta se a string é um ISBN (10 ou 13 dígitos), DOI (10.xxxx/...) ou URL
 */
export function detectLookupType(
  query: string
): "isbn" | "doi" | "url" | null {
  const trimmed = query.trim();
  if (!trimmed) return null;

  // Check DOI
  if (
    /^10\.\d{4,9}\/[-._;()/:A-Z0-9]+$/i.test(trimmed) ||
    /^https?:\/\/(dx\.)?doi\.org\/10\.\d{4,9}\//i.test(trimmed)
  ) {
    return "doi";
  }

  // Check URL
  if (
    /^https?:\/\//i.test(trimmed) ||
    /^[a-z0-9-]+(\.[a-z0-9-]+)+\/.*/i.test(trimmed)
  ) {
    return "url";
  }

  // Check ISBN (10 or 13 digits ignoring hyphens/spaces)
  const digitsOnly = trimmed.replace(/[-\s]/g, "");
  if (/^(97[89])?\d{9}[\dXx]$/.test(digitsOnly)) {
    return "isbn";
  }

  return null;
}

/**
 * Busca dados de um livro por ISBN via BrasilAPI com fallback para Google Books e OpenLibrary
 */
async function lookupByIsbn(rawIsbn: string): Promise<ReferenceFormData> {
  const isbn = rawIsbn.replace(/[-\s]/g, "").toUpperCase();

  // 1. Tentar BrasilAPI (excelente para livros brasileiros)
  try {
    const res = await fetch(`https://brasilapi.com.br/api/isbn/v1/${isbn}`);
    if (res.ok) {
      const data = await res.json();
      const { title, subtitle } = data.subtitle
        ? { title: data.title || "", subtitle: data.subtitle || "" }
        : splitTitleAndSubtitle(data.title || "");

      return {
        ...createEmptyFormData("book"),
        authors: toAuthorEntries(Array.isArray(data.authors) ? data.authors : []),
        title,
        subtitle,
        publisher: data.publisher || "",
        place: data.location || "",
        year: data.year ? String(data.year) : "",
        totalPages: data.page_count ? String(data.page_count) : "",
        isbn,
        medium: "standard",
      };
    }
  } catch {
    // Continua para o fallback
  }

  // 2. Fallback: Google Books API
  try {
    const res = await fetch(
      `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`
    );
    if (res.ok) {
      const json = await res.json();
      const item = json.items?.[0]?.volumeInfo;
      if (item) {
        const { title, subtitle } = item.subtitle
          ? { title: item.title || "", subtitle: item.subtitle || "" }
          : splitTitleAndSubtitle(item.title || "");
        const yearMatch = (item.publishedDate || "").match(/(\d{4})/);

        return {
          ...createEmptyFormData("book"),
          authors: toAuthorEntries(item.authors || []),
          title,
          subtitle,
          publisher: item.publisher || "",
          year: yearMatch ? yearMatch[1] : "",
          totalPages: item.pageCount ? String(item.pageCount) : "",
          isbn,
          medium: "standard",
        };
      }
    }
  } catch {
    // Continua para OpenLibrary
  }

  // 3. Fallback: OpenLibrary API
  const olRes = await fetch(
    `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`
  );
  if (olRes.ok) {
    const olJson = await olRes.json();
    const book = olJson[`ISBN:${isbn}`];
    if (book) {
      const { title, subtitle } = book.subtitle
        ? { title: book.title || "", subtitle: book.subtitle || "" }
        : splitTitleAndSubtitle(book.title || "");
      const yearMatch = (book.publish_date || "").match(/(\d{4})/);
      const authors = Array.isArray(book.authors)
        ? book.authors.map((a: { name?: string }) => a.name || "")
        : [];

      return {
        ...createEmptyFormData("book"),
        authors: toAuthorEntries(authors),
        title,
        subtitle,
        place: book.publish_places?.[0]?.name || "",
        publisher: book.publishers?.[0]?.name || "",
        year: yearMatch ? yearMatch[1] : "",
        totalPages: book.number_of_pages ? String(book.number_of_pages) : "",
        isbn,
        medium: "standard",
      };
    }
  }

  throw new Error("Nenhum livro encontrado para este ISBN.");
}

/**
 * Busca dados de artigo/publicação por DOI via Crossref API
 */
async function lookupByDoi(rawDoi: string): Promise<ReferenceFormData> {
  const cleanDoi = rawDoi
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");

  const res = await fetch(
    `https://api.crossref.org/works/${encodeURIComponent(cleanDoi)}`
  );
  if (!res.ok) {
    throw new Error("DOI não encontrado na base Crossref.");
  }

  const json = await res.json();
  const msg = json.message;
  if (!msg) {
    throw new Error("Resposta inválida da base Crossref.");
  }

  const authors: AuthorEntry[] = Array.isArray(msg.author)
    ? msg.author.map(
        (a: { given?: string; family?: string; name?: string }) => ({
          id: Math.random().toString(36).slice(2, 10),
          role: "author" as const,
          entityType: a.family ? ("person" as const) : ("organization" as const),
          firstName: a.given || "",
          lastName: a.family || a.name || "",
        })
      )
    : [createEmptyAuthor("author")];

  const rawTitle = Array.isArray(msg.title) ? msg.title[0] || "" : "";
  const rawSub =
    Array.isArray(msg.subtitle) && msg.subtitle[0] ? msg.subtitle[0] : "";
  const { title: partTitle, subtitle: partSubtitle } = rawSub
    ? { title: rawTitle, subtitle: rawSub }
    : splitTitleAndSubtitle(rawTitle);

  const containerTitle = Array.isArray(msg["container-title"])
    ? msg["container-title"][0] || ""
    : "";

  const dateParts =
    msg.published?.["date-parts"]?.[0] ||
    msg["published-print"]?.["date-parts"]?.[0] ||
    msg["published-online"]?.["date-parts"]?.[0] ||
    msg.created?.["date-parts"]?.[0] ||
    [];
  const year = dateParts[0] ? String(dateParts[0]) : "";

  return {
    ...createEmptyFormData("article-periodical"),
    partAuthors: authors.length > 0 ? authors : [createEmptyAuthor("author")],
    partTitle,
    partSubtitle,
    title: containerTitle,
    volume: msg.volume ? String(msg.volume) : "",
    issueNumber: msg.issue ? String(msg.issue) : "",
    pageRange: msg.page ? String(msg.page) : "",
    year,
    publisher: msg.publisher || "",
    doi: cleanDoi,
    url: `https://doi.org/${cleanDoi}`,
    accessDate: getTodayBrDate(),
    medium: "online",
  };
}

/**
 * Busca dados de página web ou artigo via rota /api/abnt-lookup
 */
async function lookupByUrl(rawUrl: string): Promise<ReferenceFormData> {
  const res = await fetch(
    `/api/abnt-lookup?url=${encodeURIComponent(rawUrl.trim())}`
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Erro ao consultar a URL.");
  }

  const yearMatch = (data.publishedDate || "").match(/(\d{4})/);
  const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());

  // Se a página possui metadados de periódico acadêmico (citation_journal_title)
  if (data.journalTitle) {
    const { title: partTitle, subtitle: partSubtitle } = splitTitleAndSubtitle(
      data.title || ""
    );
    return {
      ...createEmptyFormData("article-periodical"),
      partAuthors: toAuthorEntries(data.authors || []),
      partTitle,
      partSubtitle,
      title: data.journalTitle,
      volume: data.volume || "",
      issueNumber: data.issue || "",
      pageRange: data.pageRange || "",
      year,
      doi: data.doi || "",
      url: data.url,
      accessDate: getTodayBrDate(),
      medium: "online",
    };
  }

  // Caso geral: Website
  const { title, subtitle } = splitTitleAndSubtitle(
    data.title || data.siteName || data.hostname || ""
  );
  const hasAuthors = Array.isArray(data.authors) && data.authors.length > 0;

  return {
    ...createEmptyFormData("website"),
    authors: hasAuthors
      ? toAuthorEntries(data.authors)
      : data.siteName
        ? [
            {
              id: Math.random().toString(36).slice(2, 10),
              role: "author",
              entityType: "organization",
              firstName: "",
              lastName: data.siteName.toUpperCase(),
            },
          ]
        : [createEmptyAuthor("author")],
    title,
    subtitle: subtitle || (hasAuthors && data.siteName ? data.siteName : ""),
    year,
    medium: "online",
    url: data.url,
    accessDate: getTodayBrDate(),
  };
}

export async function performAutoLookup(
  query: string
): Promise<{ data: ReferenceFormData; detectedType: "isbn" | "doi" | "url" }> {
  const detectedType = detectLookupType(query);
  if (!detectedType) {
    throw new Error(
      "Informe um ISBN válido (10 ou 13 dígitos), um DOI (ex: 10.1590/...) ou uma URL."
    );
  }

  if (detectedType === "isbn") {
    const data = await lookupByIsbn(query);
    return { data, detectedType };
  }
  if (detectedType === "doi") {
    const data = await lookupByDoi(query);
    return { data, detectedType };
  }
  const data = await lookupByUrl(query);
  return { data, detectedType };
}
