export enum CACHE_TAGS {
  SERIES_LIST = 'series-list',
}

/**
 * How long each kind of data may be reused, in seconds, at every layer:
 *
 * - `server`: Next.js Data Cache for the fetch to the upstream API
 *   (`next: { revalidate }`), shared by every visitor and region-local.
 * - `cdn`: `s-maxage` on the tRPC response, so Vercel's edge answers
 *   without running the function at all.
 * - `swr`: `stale-while-revalidate`; once `cdn` is over the edge still
 *   answers right away with the old copy while it refreshes behind.
 * - `client`: React Query `staleTime` in the browser.
 *
 * Worst-case age of what a visitor sees is roughly `cdn + server`, plus one
 * background refresh.
 */
export const CACHE_TIERS = {
  /** Lists that change by the minute: latest updates, explore. */
  feed: { server: 60, cdn: 30, swr: 600, client: 60 },
  /** Search results. */
  search: { server: 300, cdn: 60, swr: 600, client: 60 },
  /** A series page; its chapter list ships with it on Komiku. */
  detail: { server: 120, cdn: 60, swr: 3_600, client: 120 },
  /**
   * One chapter. Its pages don't change, but the newest chapter's "next"
   * link fills in once the following chapter is out, so not a whole day.
   */
  chapter: { server: 600, cdn: 300, swr: 86_400, client: 600 },
  /** Genres, formats and other option lists. */
  reference: { server: 86_400, cdn: 86_400, swr: 604_800, client: Infinity },
} as const;

export type CacheTier = keyof typeof CACHE_TIERS;

/**
 * Which tier each public tRPC query belongs to. Procedures not listed are
 * never cached on the CDN (e.g. `anime.sources`, whose stream links can
 * expire) and use the default `staleTime` in the browser.
 */
const PROCEDURE_TIERS: Record<string, CacheTier> = {
  'series.list': 'feed',
  'series.latest': 'feed',
  'series.recommendation': 'detail',
  'series.taxonomy': 'reference',
  'series.detail': 'detail',
  'chapter.listBySeriesId': 'feed',
  'chapter.byId': 'chapter',

  'komiku.home': 'feed',
  'komiku.list': 'feed',
  'komiku.search': 'search',
  'komiku.categories': 'reference',
  'komiku.series': 'detail',
  'komiku.chapter': 'chapter',

  'anime.list': 'feed',
  'anime.hero': 'feed',
  'anime.latestEpisodes': 'feed',
  'anime.home': 'feed',
  'anime.browse': 'search',
  'anime.facets': 'reference',
  'anime.detail': 'detail',
  'anime.episodes': 'feed',
  'anime.recommendations': 'detail',
};

export function procedureTier(path: string) {
  const tier = PROCEDURE_TIERS[path];

  return tier ? CACHE_TIERS[tier] : null;
}

/** `next` fetch options that keep an upstream response for a tier. */
export const serverCache = (tier: CacheTier) => ({
  next: { revalidate: CACHE_TIERS[tier].server },
});

/**
 * `Cache-Control` for a tRPC response serving `paths` (several when
 * batched): the shortest tier among them wins, and nothing is cached if any
 * of them has no tier.
 */
export function cacheControlFor(paths: string[]) {
  const tiers = paths.map(procedureTier);

  if (tiers.length === 0 || tiers.some((tier) => tier === null)) return null;

  const cdn = Math.min(...tiers.map((tier) => tier!.cdn));
  const swr = Math.min(...tiers.map((tier) => tier!.swr));

  return `public, s-maxage=${cdn}, stale-while-revalidate=${swr}`;
}

/** Browser `staleTime` (ms) for a procedure. */
export function clientStaleTime(path: string) {
  const tier = procedureTier(path);

  return tier ? tier.client * 1_000 : 60_000;
}
