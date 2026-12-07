/**
 * Shared (client-safe) pieces of the Komiku source: normalized shapes the
 * `komiku` tRPC router returns, URL helpers and explore filter options.
 */

export const KOMIKU_BASE = '/komiku';

export const komikuSeriesHref = (id: number | string) =>
  `${KOMIKU_BASE}/series/${id}`;

export const komikuReadHref = (
  seriesId: number | string,
  chapterId: number | string,
) => `${KOMIKU_BASE}/read/${seriesId}/${chapterId}`;

/** Key under which Komiku chapters are kept in the reader's read history. */
export const komikuHistoryKey = (seriesId: number | string) =>
  `komiku:${seriesId}`;

export interface KomikuTermOption {
  id: string;
  name: string;
}

export interface KomikuCard {
  id: number;
  title: string;
  altTitle: string | null;
  thumbnail: string | null;
  cover: string | null;
  score: number | null;
  /** "Manga" / "Manhwa" / "Manhua". */
  type: string | null;
  /** Main genre ("Konsep"), e.g. "Fantasi". */
  concept: string | null;
  status: string | null;
  /** Relative time as Komiku words it, e.g. "3 jam lalu". */
  updatedAgo: string | null;
  latestChapter: { id: number; number: string } | null;
}

export interface KomikuRow {
  key: string;
  title: string;
  /** Explore query for "Lihat semua" (from the section's `more` link). */
  query: Record<string, string> | null;
  items: KomikuCard[];
}

export interface KomikuChapterLink {
  id: number;
  name: string;
  number: string;
  date: string | null;
}

export interface KomikuSeries {
  id: number;
  title: string;
  altTitle: string | null;
  thumbnail: string | null;
  cover: string | null;
  score: number | null;
  views: number | null;
  author: string | null;
  released: string | null;
  synopsis: string | null;
  summary: string[];
  previews: string[];
  type: KomikuTermOption | null;
  status: KomikuTermOption | null;
  ageRating: string | null;
  concepts: KomikuTermOption[];
  genres: KomikuTermOption[];
  extras: KomikuTermOption[];
  firstChapter: KomikuChapterLink | null;
  latestChapter: KomikuChapterLink | null;
  /** Newest first. */
  chapters: KomikuChapterLink[];
  related: Pick<KomikuCard, 'id' | 'title' | 'thumbnail' | 'score'>[];
}

export interface KomikuChapter {
  id: number;
  name: string;
  number: string;
  date: string | null;
  images: string[];
  /** Image hosts from `chapter.server`, for falling back on a failed page. */
  servers: string[];
  prev: { id: number; number: string } | null;
  next: { id: number; number: string } | null;
  series: { id: number; title: string; thumbnail: string | null } | null;
}

/* ------------------------------------------------------------------ */
/* Explore                                                             */
/* ------------------------------------------------------------------ */

/**
 * The only orderings the API really has. `modified` is what komiku.org's
 * pustaka uses for "Chapter Terbaru". Beware `orderby=update`: the server
 * doesn't know it and serves a stale cached copy of that URL. `date` and
 * any other value just fall back to `modified`, so there is no "newly
 * added" order.
 */
export const KOMIKU_SORT_OPTIONS = [
  { value: 'modified', label: 'Update terbaru' },
  { value: 'popular', label: 'Paling populer' },
] as const;

export const KOMIKU_SORT_VALUES = KOMIKU_SORT_OPTIONS.map((o) => o.value);

export type KomikuSort = (typeof KOMIKU_SORT_OPTIONS)[number]['value'];

export const KOMIKU_TYPE_OPTIONS = [
  { value: 'manga', label: 'Manga' },
  { value: 'manhwa', label: 'Manhwa' },
  { value: 'manhua', label: 'Manhua' },
];

/** Only the status values that actually return series (checked live). */
export const KOMIKU_STATUS_OPTIONS = [
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'end', label: 'Tamat' },
  { value: 'completed', label: 'Completed' },
  { value: 'hiatus', label: 'Hiatus' },
];

export const KOMIKU_FILTER_KEYS = [
  'tipe',
  'statusmanga',
  'genreutama',
  'genre',
  'other',
] as const;

export type KomikuFilterKey = (typeof KOMIKU_FILTER_KEYS)[number];

export const SOURCES = ['shinigami', 'komiku'] as const;

export type Source = (typeof SOURCES)[number];

/** Explore link for a Komiku filter, e.g. from a "Lihat semua" button. */
export function komikuExploreHref(query?: Record<string, string> | null) {
  const params = new URLSearchParams({ source: 'komiku', ...query });

  return `/explore?${params}`;
}

/** "4 December 2026" → "4 Des 2026"; unparseable dates pass through. */
export function formatKomikuDate(date: string | null) {
  if (!date) return null;

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return date;

  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(
    parsed,
  );
}

/**
 * Komiku's thumbnail CDN crops and resizes on `?resize=W,H` (komiku.org
 * uses it too); the originals are ~0.85 MB each.
 */
export function komikuImage(
  url: string | null | undefined,
  width: number,
  height: number,
) {
  if (!url) return '';

  try {
    const parsed = new URL(url);

    if (parsed.hostname !== 'thumbnail.komiku.org') return url;

    parsed.searchParams.set('resize', `${width},${height}`);

    return parsed.toString().replace('%2C', ',');
  } catch {
    return url;
  }
}
