export type MaterialTypeId =
  | "book"
  | "book-chapter"
  | "article-periodical"
  | "newspaper-article"
  | "academic"
  | "website"
  | "event-paper"
  | "event-monograph"
  | "legislation"
  | "video"
  | "software";

export type AuthorRole =
  | "author"
  | "organizer"
  | "coordinator"
  | "editor"
  | "translator"
  | "illustrator";

export type AuthorEntityType = "person" | "organization";

export interface AuthorEntry {
  id: string;
  role: AuthorRole;
  entityType: AuthorEntityType;
  firstName: string; // Para pessoa física: primeiro nome e nome do meio
  lastName: string; // Para pessoa física: último sobrenome; para organização: nome completo da entidade
}

export type PublicationMedium =
  | "standard" // Impresso
  | "online"
  | "ebook"
  | "cdrom"
  | "dvd";

export type DateFormatMode = "year" | "full" | "period";

export interface ReferenceFormData {
  typeId: MaterialTypeId;

  // Autores da parte (ex.: capítulo de livro, artigo, trabalho em evento, página de site)
  partAuthors: AuthorEntry[];
  partAuthorsEtAl: boolean;

  // Autores do todo (ex.: livro, organizadores, obra completa, site)
  authors: AuthorEntry[];
  authorsEtAl: boolean;

  // Títulos da parte (capítulo, artigo, matéria, trabalho em anais)
  partTitle: string;
  partSubtitle: string;

  // Títulos do todo (livro, periódico, jornal, monografia, site, evento, lei)
  title: string;
  subtitle: string;

  // Edição
  edition: string;
  editionRevised: boolean;
  editionUpdated: boolean;
  editionExpanded: boolean;

  // Local e Editora / Produtora / Instituição
  place: string;
  publisher: string;

  // Datas
  dateFormat: DateFormatMode;
  year: string; // Ano de publicação ou apresentação/defesa
  depositYear: string; // Ano de depósito (trabalhos acadêmicos)
  fullDate: string; // DD/MM/AAAA ou YYYY-MM-DD
  periodDate: string; // ex: jul./ago., 2. sem., primavera

  // Paginação, Volume, Número
  totalPages: string; // Número total de páginas (ex: 529 -> 529 p.)
  totalSheets: string; // Número de folhas (ex: 120 -> 120 f.)
  pageRange: string; // Páginas inicial-final (ex: 15-32 ou 9)
  volume: string; // Volume (ex: 4 -> v. 4)
  issueNumber: string; // Número/fascículo (ex: 2 -> n. 2)
  yearNumber: string; // Numeração do ano do periódico (ex: 3 -> ano 3)
  sectionOrCaderno: string; // Seção, caderno ou coluna (jornal)
  isbn: string;
  issn: string;

  // Campos de Trabalho Acadêmico (TCC, Dissertação, Tese)
  academicType: string; // ex: Trabalho de Conclusão de Curso, Dissertação, Tese
  academicDegree: string; // ex: Bacharelado em Engenharia..., Mestrado em...
  academicInstitution: string; // ex: Universidade Tecnológica Federal do Paraná
  advisor: string; // Orientador(a)
  coadvisor: string; // Coorientador(a)

  // Campos de Evento / Congresso
  eventName: string; // ex: CONGRESSO BRASILEIRO DE COMPUTAÇÃO
  eventNumber: string; // ex: 12
  eventYear: string; // ex: 2022
  eventPlace: string; // ex: Porto Alegre

  // Campos de Legislação / Atos Normativos
  jurisdiction: string; // ex: BRASIL, SÃO PAULO (Estado), CURITIBA
  normDescription: string; // Ementa (ex: Institui o Código Civil.)
  officialPublication: string; // ex: Diário Oficial da União: seção 1

  // Campos de Vídeo / Filme / Software / Extras
  directorOrCreator: string;
  durationOrSpecs: string; // ex: 135 min, son., color.
  version: string; // ex: Versão 2.1.0
  notes: string; // Nota complementar

  // Meio de publicação e Acesso Online
  medium: PublicationMedium;
  url: string;
  doi: string;
  accessDate: string; // DD/MM/AAAA ou YYYY-MM-DD
}

export interface MaterialTypeMeta {
  id: MaterialTypeId;
  label: string;
  shortLabel: string;
  description: string;
  hasPartAuthors?: boolean;
  hasPartTitle?: boolean;
  hasWholeAuthors?: boolean;
  defaultMedium?: PublicationMedium;
}

export const MATERIAL_TYPES: MaterialTypeMeta[] = [
  {
    id: "book",
    label: "Livro e/ou Folheto (Monografia no todo)",
    shortLabel: "Livro",
    description:
      "Inclui livro, manual, guia, catálogo, enciclopédia, dicionário, bíblia, entre outros.",
    hasWholeAuthors: true,
    defaultMedium: "standard",
  },
  {
    id: "book-chapter",
    label: "Capítulo ou Parte de Livro",
    shortLabel: "Capítulo de Livro",
    description:
      "Inclui seção, capítulo, volume ou fragmento de uma obra com autor próprio ou do mesmo autor.",
    hasPartAuthors: true,
    hasPartTitle: true,
    hasWholeAuthors: true,
    defaultMedium: "standard",
  },
  {
    id: "article-periodical",
    label: "Artigo, Seção e/ou Matéria de Periódico (Revista)",
    shortLabel: "Artigo de Periódico",
    description:
      "Inclui artigo científico, comunicação, editorial, entrevista, resenha em revista ou periódico.",
    hasPartAuthors: true,
    hasPartTitle: true,
    defaultMedium: "standard",
  },
  {
    id: "newspaper-article",
    label: "Artigo e/ou Matéria de Jornal",
    shortLabel: "Artigo de Jornal",
    description:
      "Inclui reportagem, notícia, editorial, entrevista e coluna publicada em jornal impresso ou online.",
    hasPartAuthors: true,
    hasPartTitle: true,
    defaultMedium: "standard",
  },
  {
    id: "academic",
    label: "Trabalho Acadêmico (TCC, Dissertação, Tese)",
    shortLabel: "TCC / Tese / Dissertação",
    description:
      "Inclui Trabalho de Conclusão de Curso (TCC), dissertação de mestrado, tese de doutorado e monografia.",
    hasWholeAuthors: true,
    defaultMedium: "standard",
  },
  {
    id: "website",
    label: "Website / Página da Internet",
    shortLabel: "Website / Site",
    description:
      "Páginas web, portais, posts de blog, artigos online ou homepages institucionais.",
    hasPartAuthors: true,
    hasPartTitle: true,
    hasWholeAuthors: true,
    defaultMedium: "online",
  },
  {
    id: "event-paper",
    label: "Trabalho / Artigo Publicado em Evento (Anais)",
    shortLabel: "Artigo em Evento / Anais",
    description:
      "Resumo ou artigo publicado em atas, anais ou proceedings de congresso, simpósio, seminário, etc.",
    hasPartAuthors: true,
    hasPartTitle: true,
    defaultMedium: "standard",
  },
  {
    id: "event-monograph",
    label: "Evento no Todo (Anais / Proceedings)",
    shortLabel: "Evento no Todo",
    description:
      "Conjunto completo das atas, anais ou proceedings de um congresso, conferência ou simpósio.",
    defaultMedium: "standard",
  },
  {
    id: "legislation",
    label: "Legislação e Atos Administrativos Normativos",
    shortLabel: "Legislação / Lei",
    description:
      "Inclui Constituição, Lei, Decreto, Medida Provisória, Portaria, Resolução, Edital, Parecer, etc.",
    defaultMedium: "standard",
  },
  {
    id: "video",
    label: "Filmes, Vídeos, YouTube, Entre Outros",
    shortLabel: "Filme / Vídeo",
    description:
      "Inclui imagens em movimento: vídeos online (YouTube, Vimeo), filmes, documentários, DVD, Blu-ray.",
    hasWholeAuthors: true,
    defaultMedium: "online",
  },
  {
    id: "software",
    label: "Software / Documento Exclusivo em Meio Eletrônico",
    shortLabel: "Software / App",
    description:
      "Inclui programas de computador, aplicativos, bases de dados, jogos eletrônicos e repositórios.",
    hasWholeAuthors: true,
    defaultMedium: "online",
  },
];

export const AUTHOR_ROLE_LABELS: Record<AuthorRole, string> = {
  author: "Autor(a)",
  organizer: "Organizador(a)",
  coordinator: "Coordenador(a)",
  editor: "Editor(a)",
  translator: "Tradutor(a)",
  illustrator: "Ilustrador(a)",
};

export function createEmptyAuthor(role: AuthorRole = "author"): AuthorEntry {
  return {
    id: Math.random().toString(36).slice(2, 10),
    role,
    entityType: "person",
    firstName: "",
    lastName: "",
  };
}

export function createEmptyFormData(
  typeId: MaterialTypeId = "book"
): ReferenceFormData {
  const meta = MATERIAL_TYPES.find((t) => t.id === typeId);
  return {
    typeId,
    partAuthors: [createEmptyAuthor("author")],
    partAuthorsEtAl: false,
    authors: [createEmptyAuthor("author")],
    authorsEtAl: false,
    partTitle: "",
    partSubtitle: "",
    title: "",
    subtitle: "",
    edition: "",
    editionRevised: false,
    editionUpdated: false,
    editionExpanded: false,
    place: "",
    publisher: "",
    dateFormat: typeId === "newspaper-article" ? "full" : "year",
    year: "",
    depositYear: "",
    fullDate: "",
    periodDate: "",
    totalPages: "",
    totalSheets: "",
    pageRange: "",
    volume: "",
    issueNumber: "",
    yearNumber: "",
    sectionOrCaderno: "",
    isbn: "",
    issn: "",
    academicType: "Trabalho de Conclusão de Curso",
    academicDegree: "",
    academicInstitution: "",
    advisor: "",
    coadvisor: "",
    eventName: "",
    eventNumber: "",
    eventYear: "",
    eventPlace: "",
    jurisdiction: "",
    normDescription: "",
    officialPublication: "",
    directorOrCreator: "",
    durationOrSpecs: "",
    version: "",
    notes: "",
    medium: meta?.defaultMedium ?? "standard",
    url: "",
    doi: "",
    accessDate: "",
  };
}
