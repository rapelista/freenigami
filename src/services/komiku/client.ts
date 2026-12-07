import { createDecipheriv } from 'node:crypto';

/**
 * Fetcher for the Komiku+ content API (index.komikid.org / content.komikid.org).
 * See komiku-content-api-brief.md for the endpoint shapes.
 *
 * Neither host needs special headers; `fetch` follows the 308 redirect on the
 * content host by default.
 */
const INDEX_URL = 'https://index.komikid.org/';
const CONTENT_URL = 'https://content.komikid.org/';

/**
 * AES-256-CBC key for the encrypted `chapter` / `image` fields:
 * PBKDF2-HMAC-SHA1("org.komiku.qyGjx5V46Tkhh7Bs", salt "179", 65536 iter, 32
 * bytes). Stored pre-derived so a cold start doesn't spend ~0.3s on PBKDF2.
 */
const KEY = Buffer.from(
  '339c654fc0cb448d3ea8da9ee05d1af4bca0b18c790e33070fabb211ab3cba64',
  'hex',
);
const IV = Buffer.from(Array.from({ length: 16 }, (_, i) => i));

export function decryptField<T>(field: string): T {
  const decipher = createDecipheriv('aes-256-cbc', KEY, IV);
  const plain = Buffer.concat([
    decipher.update(Buffer.from(field, 'base64')),
    decipher.final(),
  ]).toString('utf8');

  return JSON.parse(plain) as T;
}

export interface KomikuSeriesItem {
  id: number;
  title: string | null;
  title_alt?: string | null;
  /** Usually a string ("8.5", "-"), occasionally a number. */
  score?: string | number | null;
  date?: string | null;
  update_date?: string | null;
  author?: string | null;
  total_views?: string | null;
  thumbnail: string | null;
  cover?: string | null;
  /** Present on homepage / list items. */
  genreutama?: KomikuTerm[] | null;
  tipe?: KomikuTerm[] | null;
  statusmanga?: KomikuTerm[] | null;
  other?: KomikuTerm[] | null;
  latest_chapter?: Omit<KomikuChapterItem, 'date'>[] | null;
  summary?: string[] | string | null;
}

export interface KomikuTerm {
  id: string;
  name: string;
}

export interface KomikuChapterItem {
  id: number;
  name: string;
  number: string;
  date: string | null;
}

export interface KomikuSection {
  title: string;
  more: string | null;
  data: KomikuSeriesItem[];
}

export interface KomikuHomepage {
  success: boolean;
  trending?: KomikuSection;
  hot?: KomikuSection;
  terbaru?: KomikuSection;
  recommendation?: KomikuSection;
  genre?: Record<string, KomikuSection>;
  status?: Record<string, KomikuSection>;
}

export interface KomikuCategoryList {
  success: boolean;
  data: { category: KomikuTerm; data: KomikuTerm[] }[];
}

export interface KomikuPages {
  next_link: string | null;
  prev_link: string | null;
  current_link: string | null;
}

export interface KomikuSeriesDetail {
  series: KomikuSeriesItem & {
    previews: string[] | null;
    synopsis: string | null;
    background: string | null;
    genre: KomikuTerm[] | null;
    genreutama: KomikuTerm[] | null;
    statusmanga: KomikuTerm[] | null;
    ratemanga: KomikuTerm[] | null;
    first_chapter: KomikuChapterItem[] | null;
    latest_chapter: KomikuChapterItem[] | null;
  };
  /** Decrypted from the top-level `chapter` field; newest first. */
  chapters: KomikuChapterItem[];
  related: KomikuSeriesItem[] | null;
}

interface ChapterLink {
  id: string;
  name: string;
  number: string;
  date: string | null;
}

export interface KomikuChapterDetail {
  chapter: {
    id: number;
    name: string;
    number: string;
    date: string | null;
    previous: ChapterLink | null;
    next: ChapterLink | null;
    server: Record<string, string> | null;
  };
  series: Partial<KomikuSeriesItem> | null;
  /** Decrypted from `chapter.image`: absolute page image URLs, in order. */
  images: string[];
}

export type KomikuListFilter = Partial<
  Record<
    'orderby' | 'tipe' | 'genre' | 'genreutama' | 'statusmanga' | 'other',
    string
  >
>;

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(10_000),
  });

  if (!res.ok) throw new Error(`Komiku ${res.status} for ${url}`);

  return (await res.json()) as T;
}

/** `/manga/` for page 1, `/manga/page/{n}/` after; links in `pages` are malformed. */
function pagePath(base: string, page: number) {
  return page > 1 ? `${base}page/${page}/` : base;
}

export function getHomepage(init?: RequestInit) {
  return getJson<KomikuHomepage>(`${INDEX_URL}?content=homepage`, init);
}

export function getCategoryList(init?: RequestInit) {
  return getJson<KomikuCategoryList>(`${INDEX_URL}?content=categorylist`, init);
}

export function getCatalogue(init?: RequestInit) {
  return getJson<{
    success: boolean;
    data: Record<string, KomikuSeriesItem[]>;
  }>(`${INDEX_URL}?content=mangalist`, init);
}

export async function getSeriesList(
  filter: KomikuListFilter = {},
  page = 1,
  init?: RequestInit,
) {
  const query = new URLSearchParams(
    Object.entries(filter).filter((e): e is [string, string] => !!e[1]),
  );
  const qs = query.size ? `?${query}` : '';
  const res = await getJson<{
    success: boolean;
    pages: KomikuPages | null;
    series: KomikuSeriesItem[] | null;
  }>(`${pagePath(`${INDEX_URL}manga/`, page)}${qs}`, init);

  return {
    items: res.series ?? [],
    hasNext: !!res.pages?.next_link,
  };
}

/** Bulk fetch by id (favorites). */
export async function getSeriesByIds(ids: number[], init?: RequestInit) {
  const res = await getJson<{ series: KomikuSeriesItem[] | null }>(
    `${INDEX_URL}manga/?id=${ids.join(',')}`,
    init,
  );

  return res.series ?? [];
}

export async function searchSeries(
  query: string,
  page = 1,
  init?: RequestInit,
) {
  const s = encodeURIComponent(query.trim()).replace(/%20/g, '+');
  const res = await getJson<{
    success: boolean;
    pages: KomikuPages | null;
    manga: KomikuSeriesItem[] | null;
  }>(`${pagePath(INDEX_URL, page)}?s=${s}`, init);

  return {
    items: res.manga ?? [],
    hasNext: !!res.pages?.next_link,
  };
}

export async function getSeries(
  id: number,
  init?: RequestInit,
): Promise<KomikuSeriesDetail> {
  const res = await getJson<
    Omit<KomikuSeriesDetail, 'chapters'> & { chapter: string | null }
  >(`${CONTENT_URL}?content=manga&id=${id}`, init);
  const { chapter, ...rest } = res;

  return {
    ...rest,
    chapters: chapter ? decryptField<KomikuChapterItem[]>(chapter) : [],
  };
}

export async function getChapter(
  id: number,
  init?: RequestInit,
): Promise<KomikuChapterDetail> {
  const res = await getJson<{
    chapter: KomikuChapterDetail['chapter'] & { image: string | null };
    series: KomikuChapterDetail['series'];
  }>(`${CONTENT_URL}?content=chapter&id=${id}`, init);
  const { image, ...chapter } = res.chapter;

  return {
    chapter,
    series: res.series,
    images: image ? decryptField<string[]>(image) : [],
  };
}
