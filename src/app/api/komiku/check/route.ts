import { NextResponse } from 'next/server';

import {
  getCategoryList,
  getChapter,
  getHomepage,
  getSeries,
  getSeriesList,
  searchSeries,
} from '~/services/komiku/client';

/**
 * Smoke test for the Komiku source from wherever this is deployed (e.g. a
 * Vercel region): runs every endpoint once, end to end, and reports what
 * worked. `?series=<id>` picks the series to drill into (default: the first
 * trending one).
 */
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

interface StepResult {
  step: string;
  ok: boolean;
  ms: number;
  detail?: unknown;
  error?: string;
}

async function step<T>(
  results: StepResult[],
  name: string,
  run: () => Promise<T>,
  describe: (value: T) => unknown,
): Promise<T | undefined> {
  const start = performance.now();

  try {
    const value = await run();

    results.push({
      step: name,
      ok: true,
      ms: Math.round(performance.now() - start),
      detail: describe(value),
    });

    return value;
  } catch (error) {
    results.push({
      step: name,
      ok: false,
      ms: Math.round(performance.now() - start),
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

async function headImage(url: string) {
  const res = await fetch(url, {
    method: 'GET',
    headers: { Range: 'bytes=0-1023' },
    signal: AbortSignal.timeout(10_000),
  });

  await res.body?.cancel();
  if (!res.ok) throw new Error(`${res.status} for ${url}`);

  return { status: res.status, type: res.headers.get('content-type') };
}

export async function GET(req: Request) {
  const results: StepResult[] = [];
  const seriesParam = Number(new URL(req.url).searchParams.get('series'));

  const home = await step(results, 'homepage', getHomepage, (h) => ({
    trending: h.trending?.data.length,
    terbaru: h.terbaru?.data.length,
    genreKeys: Object.keys(h.genre ?? {}),
  }));

  await step(results, 'categorylist', getCategoryList, (c) =>
    Object.fromEntries(c.data.map((g) => [g.category.id, g.data.length])),
  );

  await step(
    results,
    'list page 2 (popular manhwa)',
    () => getSeriesList({ orderby: 'popular', tipe: 'manhwa' }, 2),
    (l) => ({
      count: l.items.length,
      hasNext: l.hasNext,
      first: l.items[0]?.title,
    }),
  );

  await step(
    results,
    'search "one piece"',
    () => searchSeries('one piece'),
    (s) => ({ count: s.items.length, first: s.items[0]?.title }),
  );

  const seriesId = seriesParam || home?.trending?.data[0]?.id || 6426;
  const series = await step(
    results,
    `series ${seriesId} (decrypt chapter list)`,
    () => getSeries(seriesId),
    (s) => ({
      title: s.series.title,
      chapters: s.chapters.length,
      latest: s.chapters[0],
      related: s.related?.length,
    }),
  );

  const chapterId = series?.chapters[0]?.id;
  const chapter = chapterId
    ? await step(
        results,
        `chapter ${chapterId} (decrypt images)`,
        () => getChapter(chapterId),
        (c) => ({
          name: c.chapter.name,
          pages: c.images.length,
          firstImage: c.images[0],
          servers: c.chapter.server,
          previous: c.chapter.previous?.id ?? null,
        }),
      )
    : undefined;

  const image = chapter?.images[0];

  if (image)
    await step(
      results,
      'page image fetch',
      () => headImage(image),
      (r) => r,
    );

  const thumb = series?.series.thumbnail;

  if (thumb)
    await step(
      results,
      'thumbnail fetch',
      () => headImage(thumb),
      (r) => r,
    );

  return NextResponse.json(
    {
      ok: results.every((r) => r.ok),
      region: process.env.VERCEL_REGION ?? 'local',
      results,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
