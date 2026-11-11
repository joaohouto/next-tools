import type {
  AuthorEntry,
  AuthorRole,
  ReferenceFormData,
} from "./types";

const ABNT_MONTHS: Record<number, string> = {
  1: "jan.",
  2: "fev.",
  3: "mar.",
  4: "abr.",
  5: "maio",
  6: "jun.",
  7: "jul.",
  8: "ago.",
  9: "set.",
  10: "out.",
  11: "nov.",
  12: "dez.",
};

const ROLE_SUFFIX: Record<AuthorRole, string> = {
  author: "",
  organizer: "(org.)",
  coordinator: "(coord.)",
  editor: "(ed.)",
  translator: "",
  illustrator: "",
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function cleanPunctuationEnd(str: string): string {
  return str.trim().replace(/[.,;:]+$/, "");
}

function ensurePeriod(str: string): string {
  const s = str.trim();
  if (!s) return "";
  if (s.endsWith(".") || s.endsWith("!") || s.endsWith("?")) return s;
  return `${s}.`;
}

/**
 * Converte "DD/MM/YYYY" ou "YYYY-MM-DD" para "10 jul. 2017" (padrão ABNT NBR 6023:2018)
 */
export function formatAbntDate(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  let day = 0;
  let month = 0;
  let year = "";

  // DD/MM/YYYY
  const brMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (brMatch) {
    day = parseInt(brMatch[1], 10);
    month = parseInt(brMatch[2], 10);
    year = brMatch[3];
  } else {
    // YYYY-MM-DD
    const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (isoMatch) {
      year = isoMatch[1];
      month = parseInt(isoMatch[2], 10);
      day = parseInt(isoMatch[3], 10);
    }
  }

  if (day > 0 && month >= 1 && month <= 12 && year) {
    const dayStr = String(day).padStart(2, "0");
    return `${dayStr} ${ABNT_MONTHS[month]} ${year}`;
  }

  return trimmed;
}

/**
 * Extrai o ano (4 dígitos) de uma data ou retorna o ano informado
 */
function extractYear(data: ReferenceFormData): string {
  if (data.year.trim()) return data.year.trim();
  if (data.fullDate.trim()) {
    const m = data.fullDate.match(/(\d{4})/);
    if (m) return m[1];
  }
  if (data.eventYear.trim()) return data.eventYear.trim();
  if (data.depositYear.trim()) return data.depositYear.trim();
  return "";
}

/**
 * Filtra autores que possuem algum conteúdo preenchido
 */
export function getValidAuthors(authors: AuthorEntry[]): AuthorEntry[] {
  return authors.filter(
    (a) => a.lastName.trim().length > 0 || a.firstName.trim().length > 0
  );
}

/**
 * Formata um único autor para a lista de referências:
 * Pessoa física: SOBRENOME, Primeiro Nome
 * Organização: NOME DA ORGANIZAÇÃO
 */
function formatSingleAuthorRef(author: AuthorEntry): string {
  if (author.entityType === "organization") {
    const org = (author.lastName || author.firstName).trim();
    return escapeHtml(org.toUpperCase());
  }

  const last = cleanPunctuationEnd(author.lastName);
  const first = author.firstName.trim();

  if (last && first) {
    return `${escapeHtml(last.toUpperCase())}, ${escapeHtml(first)}`;
  }
  if (last) {
    return escapeHtml(last.toUpperCase());
  }
  return escapeHtml(first.toUpperCase());
}

/**
 * Formata grupo de autores para a referência bibliográfica (NBR 6023:2018)
 */
export function formatAuthorsForReference(
  authors: AuthorEntry[],
  forceEtAl: boolean
): string {
  const valid = getValidAuthors(authors);
  if (valid.length === 0) return "";

  const primaryAuthors = valid.filter(
    (a) => a.role !== "translator" && a.role !== "illustrator"
  );
  const list = primaryAuthors.length > 0 ? primaryAuthors : valid;

  const mainRole = list[0].role;
  const roleSuffix = ROLE_SUFFIX[mainRole] ? ` ${ROLE_SUFFIX[mainRole]}` : "";

  const useEtAl = forceEtAl || list.length > 3;

  let formatted: string;
  if (useEtAl) {
    formatted = `${formatSingleAuthorRef(list[0])} <i>et al</i>.`;
  } else {
    formatted = list.map(formatSingleAuthorRef).join("; ");
  }

  if (roleSuffix) {
    formatted = `${cleanPunctuationEnd(formatted)}${roleSuffix}.`;
  } else {
    formatted = ensurePeriod(formatted);
  }

  return formatted;
}

/**
 * Formata tradutores e ilustradores quando presentes após o título
 */
function formatSecondaryContributors(authors: AuthorEntry[]): string {
  const valid = getValidAuthors(authors);
  const translators = valid.filter((a) => a.role === "translator");
  const illustrators = valid.filter((a) => a.role === "illustrator");

  const parts: string[] = [];
  if (translators.length > 0) {
    const names = translators
      .map((t) =>
        [t.firstName.trim(), cleanPunctuationEnd(t.lastName)]
          .filter(Boolean)
          .join(" ")
      )
      .join(", ");
    parts.push(`Tradução: ${escapeHtml(names)}.`);
  }
  if (illustrators.length > 0) {
    const names = illustrators
      .map((t) =>
        [t.firstName.trim(), cleanPunctuationEnd(t.lastName)]
          .filter(Boolean)
          .join(" ")
      )
      .join(", ");
    parts.push(`Ilustração: ${escapeHtml(names)}.`);
  }

  return parts.join(" ");
}

/**
 * Formata título e subtítulo com destaque em negrito apenas no título principal (NBR 6023:2018)
 */
function formatBoldTitleAndSubtitle(title: string, subtitle: string): string {
  const t = cleanPunctuationEnd(title);
  const s = cleanPunctuationEnd(subtitle);
  if (!t && !s) return "";
  if (t && s) {
    return `<b>${escapeHtml(t)}</b>: ${escapeHtml(s)}.`;
  }
  if (t) {
    return `<b>${escapeHtml(t)}</b>.`;
  }
  return `${escapeHtml(s)}.`;
}

/**
 * Formata título e subtítulo sem negrito (para capítulos, artigos, partes)
 */
function formatPlainTitleAndSubtitle(title: string, subtitle: string): string {
  const t = cleanPunctuationEnd(title);
  const s = cleanPunctuationEnd(subtitle);
  if (!t && !s) return "";
  if (t && s) {
    return `${escapeHtml(t)}: ${escapeHtml(s)}.`;
  }
  return `${escapeHtml(t || s)}.`;
}

/**
 * Formata edição (ex: "2. ed. rev. atual. e aum.")
 */
function formatEdition(data: ReferenceFormData): string {
  const ed = cleanPunctuationEnd(data.edition);
  if (!ed) return "";

  const isNumeric = /^\d+$/.test(ed);
  let base = isNumeric ? `${ed}. ed.` : ensurePeriod(escapeHtml(ed));

  const modifiers: string[] = [];
  if (data.editionRevised) modifiers.push("rev.");
  if (data.editionUpdated) modifiers.push("atual.");
  if (data.editionExpanded) modifiers.push("aum.");

  if (modifiers.length === 1) {
    base += ` ${modifiers[0]}`;
  } else if (modifiers.length === 2) {
    base += ` ${modifiers[0]} e ${modifiers[1]}`;
  } else if (modifiers.length === 3) {
    base += ` ${modifiers[0]}, ${modifiers[1]} e ${modifiers[2]}`;
  }

  return base;
}

/**
 * Formata Data conforme o seletor de formato (Ano, Dia/Mês/Ano ou Outros/Ano)
 */
function formatPublicationDate(data: ReferenceFormData): string {
  if (data.dateFormat === "full" && data.fullDate.trim()) {
    return escapeHtml(formatAbntDate(data.fullDate));
  }
  if (data.dateFormat === "period") {
    const p = cleanPunctuationEnd(data.periodDate);
    const y = cleanPunctuationEnd(data.year);
    const pFormatted = p.endsWith(".") ? escapeHtml(p) : escapeHtml(p);
    // preserve dot in abbreviations like jul./ago.
    const rawP = data.periodDate.trim();
    if (rawP && y) return `${escapeHtml(rawP)} ${escapeHtml(y)}`;
    return escapeHtml(rawP || y);
  }
  return escapeHtml(cleanPunctuationEnd(data.year));
}

/**
 * Formata Local, Editora e Data para livros/monografias
 * Ex: "São Paulo: Elsevier, 2004." ou "[<i>S. l.</i>]: [<i>s. n.</i>], 2004."
 */
function formatImprint(
  data: ReferenceFormData,
  options: { requirePublisher?: boolean } = { requirePublisher: true }
): string {
  const place = cleanPunctuationEnd(data.place);
  const publisher = cleanPunctuationEnd(data.publisher);
  const dateStr = formatPublicationDate(data);

  const placePart = place ? escapeHtml(place) : "[<i>S. l.</i>]";

  if (options.requirePublisher) {
    const pubPart = publisher ? escapeHtml(publisher) : "[<i>s. n.</i>]";
    if (dateStr) {
      return `${placePart}: ${pubPart}, ${dateStr}.`;
    }
    return `${placePart}: ${pubPart}.`;
  }

  // Quando editora é opcional (ex: websites)
  if (publisher) {
    if (dateStr) return `${placePart}: ${escapeHtml(publisher)}, ${dateStr}.`;
    return `${placePart}: ${escapeHtml(publisher)}.`;
  }
  if (dateStr) {
    return `${placePart}, ${dateStr}.`;
  }
  return place ? `${placePart}.` : "";
}

/**
 * Formata informações de meio eletrônico, DOI, URL e data de acesso
 */
function formatMediumAndOnline(data: ReferenceFormData): string {
  const parts: string[] = [];

  if (data.medium === "cdrom") {
    parts.push("1 CD-ROM.");
  } else if (data.medium === "dvd") {
    parts.push("1 DVD.");
  } else if (data.medium === "ebook") {
    parts.push("<i>E-book</i>.");
  }

  if (data.version.trim()) {
    parts.push(ensurePeriod(escapeHtml(data.version.trim())));
  }

  if (data.doi.trim()) {
    const cleanDoi = data.doi
      .trim()
      .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "");
    parts.push(`DOI: ${escapeHtml(cleanDoi)}.`);
  }

  if (data.medium === "online" || data.medium === "ebook" || data.url.trim()) {
    if (data.url.trim()) {
      const rawUrl = cleanPunctuationEnd(data.url.trim());
      parts.push(`Disponível em: ${escapeHtml(rawUrl)}.`);
    }
    if (data.accessDate.trim()) {
      parts.push(
        `Acesso em: ${escapeHtml(formatAbntDate(data.accessDate))}.`
      );
    }
  }

  return parts.join(" ");
}

export interface FormattedAbntResult {
  referenceHtml: string;
  referenceText: string;
  citations: {
    narrative: string; // Ex: Chiavenato (2004)
    parenthetical: string; // Ex: (Chiavenato, 2004)
    directWithPage: string; // Ex: (Chiavenato, 2004, p. 9)
  };
}

/**
 * Constrói as citações no texto de acordo com a ABNT NBR 10520:2023
 */
function buildCitations(data: ReferenceFormData): {
  narrative: string;
  parenthetical: string;
  directWithPage: string;
} {
  const year = extractYear(data) || "s.d.";
  const pageHint = data.pageRange.trim()
    ? `p. ${data.pageRange.trim()}`
    : "p. XX";

  // Determinar autores principais para a citação
  let activeAuthors: AuthorEntry[] = [];
  let isEtAl = false;

  if (
    ["book-chapter", "article-periodical", "newspaper-article", "event-paper"].includes(
      data.typeId
    )
  ) {
    activeAuthors = getValidAuthors(data.partAuthors);
    isEtAl = data.partAuthorsEtAl;
  } else if (data.typeId === "website") {
    const partValid = getValidAuthors(data.partAuthors);
    if (partValid.length > 0) {
      activeAuthors = partValid;
      isEtAl = data.partAuthorsEtAl;
    } else {
      activeAuthors = getValidAuthors(data.authors);
      isEtAl = data.authorsEtAl;
    }
  } else if (data.typeId === "legislation" && data.jurisdiction.trim()) {
    const jur = capitalizeSurname(data.jurisdiction.trim());
    return {
      narrative: `${jur} (${year})`,
      parenthetical: `(${jur}, ${year})`,
      directWithPage: `(${jur}, ${year}, ${pageHint})`,
    };
  } else if (data.typeId === "event-monograph" && data.eventName.trim()) {
    const ev = capitalizeSurname(data.eventName.trim());
    const evYear = data.eventYear.trim() || year;
    return {
      narrative: `${ev} (${evYear})`,
      parenthetical: `(${ev}, ${evYear})`,
      directWithPage: `(${ev}, ${evYear}, ${pageHint})`,
    };
  } else {
    activeAuthors = getValidAuthors(data.authors);
    isEtAl = data.authorsEtAl;
  }

  if (activeAuthors.length > 0) {
    const useEtAl = isEtAl || activeAuthors.length > 3;
    const formatCitAuthor = (a: AuthorEntry) => {
      if (a.entityType === "organization") {
        const org = (a.lastName || a.firstName).trim();
        // Siglas curtas permanecem em maiúsculas; nomes extensos em Title Case
        if (/^[A-Z0-9]{2,6}$/.test(org)) return org;
        return capitalizeSurname(org);
      }
      return capitalizeSurname(a.lastName || a.firstName);
    };

    if (useEtAl) {
      const first = formatCitAuthor(activeAuthors[0]);
      return {
        narrative: `${first} <i>et al.</i> (${year})`,
        parenthetical: `(${first} <i>et al.</i>, ${year})`,
        directWithPage: `(${first} <i>et al.</i>, ${year}, ${pageHint})`,
      };
    }

    const names = activeAuthors.map(formatCitAuthor);
    let narrativeNames = names[0];
    if (names.length === 2) {
      narrativeNames = `${names[0]} e ${names[1]}`;
    } else if (names.length === 3) {
      narrativeNames = `${names[0]}, ${names[1]} e ${names[2]}`;
    }

    const parentheticalNames = names.join("; ");

    return {
      narrative: `${narrativeNames} (${year})`,
      parenthetical: `(${parentheticalNames}, ${year})`,
      directWithPage: `(${parentheticalNames}, ${year}, ${pageHint})`,
    };
  }

  // Sem autor (entrada pelo título - NBR 10520:2023: primeira palavra em maiúsculas ou título curto)
  const mainTitle = (data.partTitle || data.title || "Título").trim();
  const words = mainTitle.split(/\s+/);
  const shortTitle =
    words.length > 1 ? `${words[0]} [...]` : words[0];

  return {
    narrative: `${shortTitle} (${year})`,
    parenthetical: `(${shortTitle}, ${year})`,
    directWithPage: `(${shortTitle}, ${year}, ${pageHint})`,
  };
}

function capitalizeSurname(raw: string): string {
  const cleaned = cleanPunctuationEnd(raw);
  if (!cleaned) return "";
  return cleaned
    .split(/\s+/)
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (idx > 0 && ["de", "da", "do", "das", "dos", "e"].includes(lower)) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

/**
 * Formata a referência completa segundo a ABNT NBR 6023:2018
 */
export function formatAbntReference(
  data: ReferenceFormData
): FormattedAbntResult {
  const segments: string[] = [];

  switch (data.typeId) {
    case "book": {
      const authorsStr = formatAuthorsForReference(
        data.authors,
        data.authorsEtAl
      );
      if (authorsStr) segments.push(authorsStr);

      const titleStr = formatBoldTitleAndSubtitle(data.title, data.subtitle);
      if (titleStr) segments.push(titleStr);

      const secondary = formatSecondaryContributors(data.authors);
      if (secondary) segments.push(secondary);

      const edStr = formatEdition(data);
      if (edStr) segments.push(edStr);

      if (data.title.trim() || data.place.trim() || data.publisher.trim() || data.year.trim()) {
        segments.push(formatImprint(data, { requirePublisher: true }));
      }

      if (data.totalPages.trim()) {
        segments.push(`${escapeHtml(cleanPunctuationEnd(data.totalPages))} p.`);
      }
      if (data.volume.trim()) {
        const v = cleanPunctuationEnd(data.volume);
        segments.push(/^\d+$/.test(v) ? `v. ${v}.` : ensurePeriod(escapeHtml(v)));
      }
      if (data.isbn.trim()) {
        segments.push(`ISBN ${escapeHtml(cleanPunctuationEnd(data.isbn))}.`);
      }
      if (data.notes.trim()) {
        segments.push(ensurePeriod(escapeHtml(data.notes)));
      }
      const onlineStr = formatMediumAndOnline(data);
      if (onlineStr) segments.push(onlineStr);
      break;
    }

    case "book-chapter": {
      const partAuthStr = formatAuthorsForReference(
        data.partAuthors,
        data.partAuthorsEtAl
      );
      if (partAuthStr) segments.push(partAuthStr);

      const partTitleStr = formatPlainTitleAndSubtitle(
        data.partTitle,
        data.partSubtitle
      );
      if (partTitleStr) segments.push(partTitleStr);

      const wholeAuthStr = formatAuthorsForReference(
        data.authors,
        data.authorsEtAl
      );
      const bookTitleStr = formatBoldTitleAndSubtitle(
        data.title,
        data.subtitle
      );

      if (wholeAuthStr || bookTitleStr) {
        const inParts = ["<i>In</i>:"];
        if (wholeAuthStr) inParts.push(wholeAuthStr);
        if (bookTitleStr) inParts.push(bookTitleStr);
        segments.push(inParts.join(" "));
      }

      const edStr = formatEdition(data);
      if (edStr) segments.push(edStr);

      if (data.title.trim() || data.place.trim() || data.publisher.trim() || data.year.trim()) {
        segments.push(formatImprint(data, { requirePublisher: true }));
      }

      if (data.volume.trim()) {
        segments.push(`v. ${escapeHtml(cleanPunctuationEnd(data.volume))},`);
      }
      if (data.pageRange.trim()) {
        segments.push(`p. ${escapeHtml(cleanPunctuationEnd(data.pageRange))}.`);
      }
      if (data.notes.trim()) {
        segments.push(ensurePeriod(escapeHtml(data.notes)));
      }
      const onlineStr = formatMediumAndOnline(data);
      if (onlineStr) segments.push(onlineStr);
      break;
    }

    case "article-periodical": {
      const partAuthStr = formatAuthorsForReference(
        data.partAuthors,
        data.partAuthorsEtAl
      );
      if (partAuthStr) segments.push(partAuthStr);

      const artTitleStr = formatPlainTitleAndSubtitle(
        data.partTitle,
        data.partSubtitle
      );
      if (artTitleStr) segments.push(artTitleStr);

      // Título do periódico em negrito seguido de vírgula e demais elementos
      const journalTitle = cleanPunctuationEnd(data.title);
      const journalSub = cleanPunctuationEnd(data.subtitle);
      let journalHeader = "";
      if (journalTitle && journalSub) {
        journalHeader = `<b>${escapeHtml(journalTitle)}</b>: ${escapeHtml(journalSub)}`;
      } else if (journalTitle) {
        journalHeader = `<b>${escapeHtml(journalTitle)}</b>`;
      }

      const commaParts: string[] = [];
      if (journalHeader) commaParts.push(journalHeader);
      if (data.place.trim()) {
        commaParts.push(escapeHtml(cleanPunctuationEnd(data.place)));
      }
      if (data.yearNumber.trim()) {
        commaParts.push(`ano ${escapeHtml(cleanPunctuationEnd(data.yearNumber))}`);
      }
      if (data.volume.trim()) {
        commaParts.push(`v. ${escapeHtml(cleanPunctuationEnd(data.volume))}`);
      }
      if (data.issueNumber.trim()) {
        commaParts.push(`n. ${escapeHtml(cleanPunctuationEnd(data.issueNumber))}`);
      }
      if (data.edition.trim()) {
        commaParts.push(`${escapeHtml(cleanPunctuationEnd(data.edition))}. ed.`);
      }
      if (data.pageRange.trim()) {
        commaParts.push(`p. ${escapeHtml(cleanPunctuationEnd(data.pageRange))}`);
      }
      const dateStr = formatPublicationDate(data);
      if (dateStr) {
        commaParts.push(dateStr);
      }

      if (commaParts.length > 0) {
        segments.push(ensurePeriod(commaParts.join(", ")));
      }

      if (data.issn.trim()) {
        segments.push(`ISSN ${escapeHtml(cleanPunctuationEnd(data.issn))}.`);
      }
      if (data.notes.trim()) {
        segments.push(ensurePeriod(escapeHtml(data.notes)));
      }
      const onlineStr = formatMediumAndOnline(data);
      if (onlineStr) segments.push(onlineStr);
      break;
    }

    case "newspaper-article": {
      const partAuthStr = formatAuthorsForReference(
        data.partAuthors,
        data.partAuthorsEtAl
      );
      if (partAuthStr) segments.push(partAuthStr);

      const artTitleStr = formatPlainTitleAndSubtitle(
        data.partTitle,
        data.partSubtitle
      );
      if (artTitleStr) segments.push(artTitleStr);

      const paperTitle = cleanPunctuationEnd(data.title);
      const commaParts: string[] = [];
      if (paperTitle) {
        commaParts.push(`<b>${escapeHtml(paperTitle)}</b>`);
      }
      if (data.place.trim()) {
        commaParts.push(escapeHtml(cleanPunctuationEnd(data.place)));
      }
      if (data.yearNumber.trim()) {
        commaParts.push(`ano ${escapeHtml(cleanPunctuationEnd(data.yearNumber))}`);
      }
      if (data.issueNumber.trim()) {
        commaParts.push(`n. ${escapeHtml(cleanPunctuationEnd(data.issueNumber))}`);
      }
      const dateStr = formatPublicationDate(data);
      if (dateStr) {
        commaParts.push(dateStr);
      }

      if (commaParts.length > 0) {
        segments.push(ensurePeriod(commaParts.join(", ")));
      }

      const secParts: string[] = [];
      if (data.sectionOrCaderno.trim()) {
        secParts.push(escapeHtml(cleanPunctuationEnd(data.sectionOrCaderno)));
      }
      if (data.pageRange.trim()) {
        secParts.push(`p. ${escapeHtml(cleanPunctuationEnd(data.pageRange))}`);
      }
      if (secParts.length > 0) {
        segments.push(ensurePeriod(secParts.join(", ")));
      }

      const onlineStr = formatMediumAndOnline(data);
      if (onlineStr) segments.push(onlineStr);
      break;
    }

    case "academic": {
      const authorsStr = formatAuthorsForReference(
        data.authors,
        data.authorsEtAl
      );
      if (authorsStr) segments.push(authorsStr);

      const titleStr = formatBoldTitleAndSubtitle(data.title, data.subtitle);
      if (titleStr) segments.push(titleStr);

      if (data.advisor.trim()) {
        segments.push(
          `Orientador: ${escapeHtml(cleanPunctuationEnd(data.advisor))}.`
        );
      }
      if (data.coadvisor.trim()) {
        segments.push(
          `Coorientador: ${escapeHtml(cleanPunctuationEnd(data.coadvisor))}.`
        );
      }

      if (data.depositYear.trim()) {
        segments.push(`${escapeHtml(cleanPunctuationEnd(data.depositYear))}.`);
      }

      if (data.totalSheets.trim()) {
        segments.push(`${escapeHtml(cleanPunctuationEnd(data.totalSheets))} f.`);
      } else if (data.totalPages.trim()) {
        segments.push(`${escapeHtml(cleanPunctuationEnd(data.totalPages))} p.`);
      }

      // Ex: Trabalho de Conclusão de Curso (Bacharelado em Engenharia Industrial Mecânica) - Universidade Tecnológica Federal do Paraná, Curitiba, 2008.
      const workType = cleanPunctuationEnd(data.academicType);
      const degree = cleanPunctuationEnd(data.academicDegree);
      const inst = cleanPunctuationEnd(data.academicInstitution);
      const place = cleanPunctuationEnd(data.place);
      const defYear = cleanPunctuationEnd(data.year);

      let typeAndDegree = "";
      if (workType && degree) {
        typeAndDegree = `${escapeHtml(workType)} (${escapeHtml(degree)})`;
      } else if (workType) {
        typeAndDegree = escapeHtml(workType);
      } else if (degree) {
        typeAndDegree = `(${escapeHtml(degree)})`;
      }

      const tailCommaParts: string[] = [];
      if (inst) tailCommaParts.push(escapeHtml(inst));
      if (place) tailCommaParts.push(escapeHtml(place));
      if (defYear) tailCommaParts.push(escapeHtml(defYear));

      if (typeAndDegree && tailCommaParts.length > 0) {
        segments.push(`${typeAndDegree} - ${tailCommaParts.join(", ")}.`);
      } else if (typeAndDegree) {
        segments.push(`${typeAndDegree}.`);
      } else if (tailCommaParts.length > 0) {
        segments.push(`${tailCommaParts.join(", ")}.`);
      }

      const onlineStr = formatMediumAndOnline(data);
      if (onlineStr) segments.push(onlineStr);
      break;
    }

    case "website": {
      const partAuthStr = formatAuthorsForReference(
        data.partAuthors,
        data.partAuthorsEtAl
      );
      const wholeAuthStr = formatAuthorsForReference(
        data.authors,
        data.authorsEtAl
      );

      if (partAuthStr && data.partTitle.trim()) {
        segments.push(partAuthStr);
        segments.push(
          formatPlainTitleAndSubtitle(data.partTitle, data.partSubtitle)
        );
        const inParts = ["<i>In</i>:"];
        if (wholeAuthStr) inParts.push(wholeAuthStr);
        const siteTitle = formatBoldTitleAndSubtitle(data.title, data.subtitle);
        if (siteTitle) inParts.push(siteTitle);
        segments.push(inParts.join(" "));
      } else {
        const auth = wholeAuthStr || partAuthStr;
        if (auth) segments.push(auth);
        const mainTitle = formatBoldTitleAndSubtitle(
          data.title || data.partTitle,
          data.subtitle || data.partSubtitle
        );
        if (mainTitle) segments.push(mainTitle);
      }

      const edStr = formatEdition(data);
      if (edStr) segments.push(edStr);

      if (
        data.title.trim() ||
        data.partTitle.trim() ||
        data.place.trim() ||
        data.publisher.trim() ||
        data.year.trim() ||
        data.fullDate.trim()
      ) {
        segments.push(formatImprint(data, { requirePublisher: false }));
      }

      if (data.notes.trim()) {
        segments.push(ensurePeriod(escapeHtml(data.notes)));
      }

      const onlineStr = formatMediumAndOnline(data);
      if (onlineStr) segments.push(onlineStr);
      break;
    }

    case "event-paper": {
      const partAuthStr = formatAuthorsForReference(
        data.partAuthors,
        data.partAuthorsEtAl
      );
      if (partAuthStr) segments.push(partAuthStr);

      const paperTitleStr = formatPlainTitleAndSubtitle(
        data.partTitle,
        data.partSubtitle
      );
      if (paperTitleStr) segments.push(paperTitleStr);

      // In: NOME DO EVENTO, número., ano, local.
      const evParts: string[] = [];
      if (data.eventName.trim()) {
        evParts.push(escapeHtml(cleanPunctuationEnd(data.eventName).toUpperCase()));
      }
      if (data.eventNumber.trim()) {
        const n = cleanPunctuationEnd(data.eventNumber);
        evParts.push(/^\d+$/.test(n) ? `${n}.` : escapeHtml(n));
      }
      if (data.eventYear.trim()) {
        evParts.push(escapeHtml(cleanPunctuationEnd(data.eventYear)));
      }
      if (data.eventPlace.trim()) {
        evParts.push(escapeHtml(cleanPunctuationEnd(data.eventPlace)));
      }

      if (evParts.length > 0) {
        segments.push(`<i>In</i>: ${ensurePeriod(evParts.join(", "))}`);
      }

      const annalsTitle = formatBoldTitleAndSubtitle(
        data.title || "Anais [...]",
        data.subtitle
      );
      if (annalsTitle) segments.push(annalsTitle);

      if (data.place.trim() || data.publisher.trim() || data.year.trim()) {
        const placePart = data.place.trim()
          ? escapeHtml(cleanPunctuationEnd(data.place))
          : "[<i>S. l.</i>]";
        const pubPart = data.publisher.trim()
          ? escapeHtml(cleanPunctuationEnd(data.publisher))
          : "[<i>s. n.</i>]";
        const yr = cleanPunctuationEnd(data.year || data.eventYear);
        const imprint = yr
          ? `${placePart}: ${pubPart}, ${escapeHtml(yr)}.`
          : `${placePart}: ${pubPart}.`;
        segments.push(imprint);
      }

      if (data.pageRange.trim()) {
        segments.push(`p. ${escapeHtml(cleanPunctuationEnd(data.pageRange))}.`);
      }

      const onlineStr = formatMediumAndOnline(data);
      if (onlineStr) segments.push(onlineStr);
      break;
    }

    case "event-monograph": {
      const evParts: string[] = [];
      if (data.eventName.trim()) {
        evParts.push(escapeHtml(cleanPunctuationEnd(data.eventName).toUpperCase()));
      }
      if (data.eventNumber.trim()) {
        const n = cleanPunctuationEnd(data.eventNumber);
        evParts.push(/^\d+$/.test(n) ? `${n}.` : escapeHtml(n));
      }
      if (data.eventYear.trim()) {
        evParts.push(escapeHtml(cleanPunctuationEnd(data.eventYear)));
      }
      if (data.eventPlace.trim()) {
        evParts.push(escapeHtml(cleanPunctuationEnd(data.eventPlace)));
      }

      if (evParts.length > 0) {
        segments.push(ensurePeriod(evParts.join(", ")));
      }

      const annalsTitle = formatBoldTitleAndSubtitle(
        data.title || "Anais [...]",
        data.subtitle
      );
      if (annalsTitle) segments.push(annalsTitle);

      if (data.place.trim() || data.publisher.trim() || data.year.trim()) {
        segments.push(formatImprint(data, { requirePublisher: true }));
      }

      const onlineStr = formatMediumAndOnline(data);
      if (onlineStr) segments.push(onlineStr);
      break;
    }

    case "legislation": {
      if (data.jurisdiction.trim()) {
        segments.push(
          ensurePeriod(escapeHtml(cleanPunctuationEnd(data.jurisdiction).toUpperCase()))
        );
      }

      if (data.title.trim()) {
        segments.push(ensurePeriod(escapeHtml(cleanPunctuationEnd(data.title))));
      }

      if (data.normDescription.trim()) {
        segments.push(ensurePeriod(escapeHtml(data.normDescription.trim())));
      }

      // Publicação oficial (ex: Diário Oficial da União: seção 1, Brasília, DF, ano 139, n. 8, p. 1-74, 11 jan. 2002.)
      if (data.officialPublication.trim()) {
        const pubRaw = cleanPunctuationEnd(data.officialPublication);
        const colonIdx = pubRaw.indexOf(":");
        let pubFormatted = "";
        if (colonIdx > 0) {
          pubFormatted = `<b>${escapeHtml(pubRaw.slice(0, colonIdx))}</b>:${escapeHtml(
            pubRaw.slice(colonIdx + 1)
          )}`;
        } else {
          pubFormatted = `<b>${escapeHtml(pubRaw)}</b>`;
        }

        const commaParts = [pubFormatted];
        if (data.place.trim()) {
          commaParts.push(escapeHtml(cleanPunctuationEnd(data.place)));
        }
        if (data.yearNumber.trim()) {
          commaParts.push(`ano ${escapeHtml(cleanPunctuationEnd(data.yearNumber))}`);
        }
        if (data.volume.trim()) {
          commaParts.push(`v. ${escapeHtml(cleanPunctuationEnd(data.volume))}`);
        }
        if (data.issueNumber.trim()) {
          commaParts.push(`n. ${escapeHtml(cleanPunctuationEnd(data.issueNumber))}`);
        }
        if (data.pageRange.trim()) {
          commaParts.push(`p. ${escapeHtml(cleanPunctuationEnd(data.pageRange))}`);
        }
        const dateStr = formatPublicationDate(data);
        if (dateStr) {
          commaParts.push(dateStr);
        }

        segments.push(ensurePeriod(commaParts.join(", ")));
      } else {
        const imprint = formatImprint(data, { requirePublisher: false });
        if (imprint) segments.push(imprint);
      }

      const onlineStr = formatMediumAndOnline(data);
      if (onlineStr) segments.push(onlineStr);
      break;
    }

    case "video": {
      const authorsStr = formatAuthorsForReference(
        data.authors,
        data.authorsEtAl
      );
      if (authorsStr) {
        segments.push(authorsStr);
        const titleStr = formatBoldTitleAndSubtitle(data.title, data.subtitle);
        if (titleStr) segments.push(titleStr);
      } else if (data.title.trim()) {
        // Sem autor: entrada pelo título com a primeira palavra em MAIÚSCULAS
        const words = cleanPunctuationEnd(data.title).split(/\s+/);
        const firstWord = escapeHtml(words[0].toUpperCase());
        const rest = words.slice(1).join(" ");
        const titleHtml = rest
          ? `${firstWord} ${escapeHtml(rest)}`
          : firstWord;
        if (data.subtitle.trim()) {
          segments.push(
            `<b>${titleHtml}</b>: ${escapeHtml(cleanPunctuationEnd(data.subtitle))}.`
          );
        } else {
          segments.push(`<b>${titleHtml}</b>.`);
        }
      }

      if (data.directorOrCreator.trim()) {
        segments.push(ensurePeriod(escapeHtml(data.directorOrCreator.trim())));
      }

      if (data.place.trim() || data.publisher.trim() || data.year.trim()) {
        segments.push(formatImprint(data, { requirePublisher: false }));
      }

      if (data.durationOrSpecs.trim()) {
        segments.push(ensurePeriod(escapeHtml(data.durationOrSpecs.trim())));
      }

      const onlineStr = formatMediumAndOnline(data);
      if (onlineStr) segments.push(onlineStr);
      break;
    }

    case "software": {
      const authorsStr = formatAuthorsForReference(
        data.authors,
        data.authorsEtAl
      );
      if (authorsStr) segments.push(authorsStr);

      const titleStr = formatBoldTitleAndSubtitle(data.title, data.subtitle);
      if (titleStr) segments.push(titleStr);

      if (data.place.trim() || data.publisher.trim() || data.year.trim()) {
        segments.push(formatImprint(data, { requirePublisher: false }));
      }

      if (data.durationOrSpecs.trim()) {
        segments.push(ensurePeriod(escapeHtml(data.durationOrSpecs.trim())));
      }

      const onlineStr = formatMediumAndOnline(data);
      if (onlineStr) segments.push(onlineStr);
      break;
    }
  }

  const referenceHtml = segments.filter(Boolean).join(" ").trim();
  const referenceText = referenceHtml
    .replace(/<\/?(b|i)>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

  const citations = buildCitations(data);

  return {
    referenceHtml,
    referenceText,
    citations,
  };
}

/**
 * Serializa e desserializa dados do formulário para compartilhamento via URL
 */
export function encodeFormToQuery(data: ReferenceFormData): string {
  try {
    const json = JSON.stringify(data);
    const base64 =
      typeof window !== "undefined"
        ? window.btoa(encodeURIComponent(json))
        : Buffer.from(encodeURIComponent(json)).toString("base64");
    const params = new URLSearchParams();
    params.set("type", data.typeId);
    params.set("ref", base64);
    return params.toString();
  } catch {
    return "";
  }
}

export function decodeFormFromQuery(
  searchParams: URLSearchParams
): ReferenceFormData | null {
  try {
    const refParam = searchParams.get("ref");
    if (!refParam) return null;
    const decoded =
      typeof window !== "undefined"
        ? decodeURIComponent(window.atob(refParam))
        : decodeURIComponent(Buffer.from(refParam, "base64").toString("utf-8"));
    const parsed = JSON.parse(decoded) as ReferenceFormData;
    if (!parsed || typeof parsed !== "object" || !parsed.typeId) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Divide um nome completo (ex: "Maria Andrade de Lima" ou "João Silva Filho")
 * em { firstName, lastName } segundo as regras de entrada de autor da ABNT
 */
export function splitFullNameForAbnt(fullName: string): {
  firstName: string;
  lastName: string;
} {
  const cleaned = fullName.trim().replace(/\s+/g, " ");
  if (!cleaned) return { firstName: "", lastName: "" };

  // Se já estiver no formato "SOBRENOME, Nome"
  if (cleaned.includes(",")) {
    const [last, ...rest] = cleaned.split(",");
    return {
      lastName: last.trim(),
      firstName: rest.join(",").trim(),
    };
  }

  const parts = cleaned.split(" ");
  if (parts.length === 1) {
    return { firstName: "", lastName: parts[0] };
  }

  const agnomes = ["FILHO", "FILHA", "JUNIOR", "JÚNIOR", "JR", "JR.", "NETO", "NETA", "SOBRINHO", "SOBRINHA"];
  const lastWordUpper = parts[parts.length - 1]
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (parts.length >= 3 && agnomes.includes(lastWordUpper)) {
    const lastName = `${parts[parts.length - 2]} ${parts[parts.length - 1]}`;
    const firstName = parts.slice(0, -2).join(" ");
    return { firstName, lastName };
  }

  return {
    firstName: parts.slice(0, -1).join(" "),
    lastName: parts[parts.length - 1],
  };
}
