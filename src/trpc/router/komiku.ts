import { TRPCError } from '@trpc/server';
import { z } from 'zod';

import type {
  KomikuCard,
  KomikuChapter,
  KomikuChapterLink,
  KomikuRow,
  KomikuSeries,
  KomikuTermOption,
} from '~/lib/komiku';
import { serverCache } from '~/configs/cache';
import { KOMIKU_SORT_VALUES, KOMIKU_STATUS_OPTIONS } from '~/lib/komiku';
import {
  getCategoryList,
  getChapter,
  getHomepage,
  getSeries,
  getSeriesList,
  searchSeries,
  type KomikuChapterItem,
  type KomikuSection,
  type KomikuSeriesItem,
  type KomikuTerm,
} from '~/services/komiku/client';
import { appProcedure, router } from '~/trpc/init';

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

/** Komiku text can carry HTML entities ("Chapter &gt;100", "&#8217;"). */
function decode(value: string): string;
function decode(value: string | null | undefined): string | null;
function decode(value: string | null | undefined) {
  if (value == null) return null;

  return value
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) =>
      String.fromCodePoint(parseInt(code, 16)),
    )
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name] ?? match)
    .trim();
}

const text = (value: string | null | undefined) => decode(value) || null;

function toNumber(value: string | number | null | undefined) {
  const parsed = typeof value === 'number' ? value : parseFloat(value ?? '');

  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

const term = (terms?: KomikuTerm[] | null): KomikuTermOption | null =>
  terms?.[0] ? { id: terms[0].id, name: decode(terms[0].name) } : null;

const terms = (list?: KomikuTerm[] | null): KomikuTermOption[] =>
  (list ?? []).map((t) => ({ id: t.id, name: decode(t.name) }));

function toCard(item: KomikuSeriesItem): KomikuCard {
  const latest = item.latest_chapter?.[0];

  return {
    id: item.id,
    title: decode(item.title) || 'Tanpa judul',
    altTitle: text(item.title_alt),
    thumbnail: text(item.thumbnail),
    cover: text(item.cover),
    score: toNumber(item.score),
    type: term(item.tipe)?.name ?? null,
    concept: term(item.genreutama)?.name ?? null,
    status: term(item.statusmanga)?.name ?? null,
    updatedAgo: text(item.update_date),
    latestChapter: latest
      ? { id: Number(latest.id), number: String(latest.number) }
      : null,
  };
}

const toChapterLink = (chapter: KomikuChapterItem): KomikuChapterLink => ({
  id: Number(chapter.id),
  name: decode(chapter.name),
  number: String(chapter.number).trim(),
  date: text(chapter.date),
});

/** The explore query a section's `more` URL points at, if any. */
function moreQuery(more: string | null) {
  if (!more) return null;

  try {
    const query = Object.fromEntries(new URL(more).searchParams);

    // e.g. the "Baru" row links to `?orderby=date`, an order the list
    // endpoint can't actually give; a "Lihat semua" there would mislead.
    if (
      query.orderby &&
      !(KOMIKU_SORT_VALUES as readonly string[]).includes(query.orderby)
    ) {
      return null;
    }

    return Object.keys(query).length ? query : null;
  } catch {
    return null;
  }
}

const toRow = (key: string, section?: KomikuSection): KomikuRow | null =>
  section?.data?.length
    ? {
        key,
        title: decode(section.title),
        query: moreQuery(section.more),
        items: section.data.map(toCard),
      }
    : null;

function badGateway(error: unknown): never {
  throw new TRPCError({
    code: 'BAD_GATEWAY',
    message: 'Komiku tidak merespons',
    cause: error,
  });
}

const filterInput = z.object({
  orderby: z.enum(['modified', 'popular']).optional(),
  tipe: z.string().optional(),
  statusmanga: z.string().optional(),
  genreutama: z.string().optional(),
  genre: z.string().optional(),
  other: z.string().optional(),
  // Page number, set by `useInfiniteQuery`.
  cursor: z.number().int().min(1).nullish(),
});

/** Categories that are valid explore filters (the rest are server noise). */
const FILTER_CATEGORIES = ['tipe', 'genreutama', 'genre', 'other'] as const;

export const komikuRouter = router({
  home: appProcedure.query(async () => {
    const home = await getHomepage(serverCache('feed')).catch(badGateway);

    const rows = [
      ...Object.entries(home.genre ?? {}).map(([key, section]) =>
        toRow(`genre-${key}`, section),
      ),
      ...Object.entries(home.status ?? {}).map(([key, section]) =>
        toRow(`status-${key}`, section),
      ),
    ].filter((row): row is KomikuRow => row !== null);

    return {
      trending: (home.trending?.data ?? []).map(toCard),
      hot: toRow('hot', home.hot),
      recommendation: toRow('recommendation', home.recommendation),
      rows,
    };
  }),

  categories: appProcedure.query(async () => {
    const list = await getCategoryList(serverCache('reference')).catch(
      badGateway,
    );
    const byId = Object.fromEntries(
      list.data.map((group) => [group.category.id, terms(group.data)]),
    );

    return {
      ...(Object.fromEntries(
        FILTER_CATEGORIES.map((id) => [id, byId[id] ?? []]),
      ) as Record<(typeof FILTER_CATEGORIES)[number], KomikuTermOption[]>),
      tipe: (byId.tipe ?? []).filter((t) => t.id !== 'chapter'),
      statusmanga: KOMIKU_STATUS_OPTIONS.map((o) => ({
        id: o.value,
        name: o.label,
      })),
    };
  }),

  list: appProcedure.input(filterInput).query(async ({ input }) => {
    const { cursor, ...filter } = input;
    const page = cursor ?? 1;
    const res = await getSeriesList(filter, page, serverCache('feed')).catch(
      badGateway,
    );

    return {
      items: res.items.map(toCard),
      nextCursor: res.hasNext ? page + 1 : null,
    };
  }),

  search: appProcedure
    .input(
      z.object({
        q: z.string().trim().min(1),
        cursor: z.number().int().min(1).nullish(),
      }),
    )
    .query(async ({ input }) => {
      const page = input.cursor ?? 1;
      const res = await searchSeries(
        input.q,
        page,
        serverCache('search'),
      ).catch(badGateway);

      return {
        items: res.items.map(toCard),
        nextCursor: res.hasNext ? page + 1 : null,
      };
    }),

  series: appProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }): Promise<KomikuSeries> => {
      const res = await getSeries(input.id, serverCache('detail')).catch(
        badGateway,
      );
      const s = res.series;

      if (!s?.id) throw new TRPCError({ code: 'NOT_FOUND' });

      const summary = Array.isArray(s.summary)
        ? s.summary
        : s.summary
          ? [s.summary]
          : [];

      return {
        id: s.id,
        title: decode(s.title) || 'Tanpa judul',
        altTitle: text(s.title_alt),
        thumbnail: text(s.thumbnail),
        cover: text(s.cover),
        score: toNumber(s.score),
        views: toNumber(s.total_views),
        author: text(s.author),
        released: text(s.date),
        synopsis: text(s.synopsis),
        summary: summary.map((line) => decode(line)).filter(Boolean),
        previews: (s.previews ?? []).map((url) => url.trim()).filter(Boolean),
        type: term(s.tipe),
        status: term(s.statusmanga),
        ageRating: term(s.ratemanga)?.name ?? null,
        concepts: terms(s.genreutama),
        genres: terms(s.genre),
        extras: terms(s.other),
        firstChapter: s.first_chapter?.[0]
          ? toChapterLink(s.first_chapter[0])
          : null,
        latestChapter: s.latest_chapter?.[0]
          ? toChapterLink(s.latest_chapter[0])
          : null,
        chapters: res.chapters.map(toChapterLink),
        related: (res.related ?? []).map((item) => ({
          id: item.id,
          title: decode(item.title) || 'Tanpa judul',
          thumbnail: text(item.thumbnail),
          score: toNumber(item.score),
        })),
      };
    }),

  chapter: appProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }): Promise<KomikuChapter> => {
      const res = await getChapter(input.id, serverCache('chapter')).catch(
        badGateway,
      );
      const c = res.chapter;

      if (!c?.id) throw new TRPCError({ code: 'NOT_FOUND' });

      const link = (value: { id: string; number: string } | null) =>
        value ? { id: Number(value.id), number: String(value.number) } : null;

      return {
        id: Number(c.id),
        name: decode(c.name),
        number: String(c.number).trim(),
        date: text(c.date),
        images: res.images,
        servers: Object.values(c.server ?? {}),
        prev: link(c.previous),
        next: link(c.next),
        series: res.series?.id
          ? {
              id: res.series.id,
              title: decode(res.series.title) || 'Tanpa judul',
              thumbnail: text(res.series.thumbnail),
            }
          : null,
      };
    }),
});
