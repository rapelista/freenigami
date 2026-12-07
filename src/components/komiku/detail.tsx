'use client';

import { Skeleton } from '@heroui/react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownUp,
  ArrowLeft,
  Play,
  Rocket,
  Search,
  TriangleAlert,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { preconnect } from 'react-dom';

import { Carousel, CarouselItem } from '~/components/ui/carousel';
import { LoadMore } from '~/components/ui/load-more';
import { formatCompact } from '~/lib/format';
import {
  formatKomikuDate,
  komikuExploreHref,
  komikuImage,
  komikuHistoryKey,
  komikuReadHref,
  komikuSeriesHref,
  type KomikuSeries,
} from '~/lib/komiku';
import { cn } from '~/lib/utils';
import { useReaderSettings } from '~/stores/reader';
import { trpc } from '~/trpc/client';

import { KomikuSeriesBookmarkButton } from './bookmark';
import { KomikuCover } from './card';

const CHAPTER_STEP = 50;
const EMPTY: string[] = [];

export function KomikuSeriesDetail({ id }: { id: number }) {
  // The cover is the LCP image; open its connection before the data lands.
  preconnect('https://thumbnail.komiku.org');

  const { data, isLoading, isError, refetch } = useQuery(
    trpc.komiku.series.queryOptions({ id }),
  );

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-center">
        <TriangleAlert className="size-8 text-accent" />
        <p className="font-semibold">Komik ini tidak bisa dimuat dari Komiku</p>
        <button
          className="accent-gradient mt-2 rounded-lg px-4 py-2 text-sm font-medium"
          type="button"
          onClick={() => refetch()}
        >
          Coba lagi
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <Header data={data} isLoading={isLoading} />
      {data ? <Chapters series={data} /> : <ChaptersSkeleton />}
      {data && data.related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold">Komik Serupa</h2>
          <Carousel label="Komik serupa">
            {data.related.map((series) => (
              <CarouselItem key={series.id}>
                <Link
                  className="group block"
                  href={komikuSeriesHref(series.id)}
                >
                  <KomikuCover
                    className="rounded-xl"
                    series={series}
                    sizes="(min-width: 1024px) 180px, 40vw"
                  />
                  <p className="mt-2 truncate text-sm font-semibold group-hover:text-accent">
                    {series.title}
                  </p>
                </Link>
              </CarouselItem>
            ))}
          </Carousel>
        </section>
      )}
    </div>
  );
}

function Header({
  data,
  isLoading,
}: {
  data?: KomikuSeries;
  isLoading: boolean;
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);

  const stats = data
    ? [
        { label: 'Rating', value: data.score?.toFixed(1) ?? '-' },
        {
          label: 'Views',
          value: data.views ? formatCompact(data.views) : '-',
        },
        { label: 'Chapter', value: formatCompact(data.chapters.length) },
        { label: 'Usia', value: data.ageRating ? `${data.ageRating}+` : '-' },
      ]
    : [];

  const tags = data
    ? [
        ...data.concepts.map((t) => ({ ...t, key: 'genreutama' })),
        ...data.genres.map((t) => ({ ...t, key: 'genre' })),
      ]
    : [];

  return (
    <div className="relative space-y-6">
      {data?.cover && (
        // Blurred landscape cover behind the header.
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-6 -z-10 h-72 overflow-hidden mask-b-from-20% opacity-40"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt=""
            className="size-full scale-110 object-cover blur-2xl"
            src={komikuImage(data.cover, 640, 360)}
          />
        </div>
      )}

      <button
        aria-label="Kembali"
        className="flex size-10 items-center justify-center rounded-lg bg-amber-soft text-accent transition-colors hover:bg-amber-soft/70"
        type="button"
        onClick={() => {
          if (window.history.length > 1) router.back();
          else router.push('/?source=komiku');
        }}
      >
        <ArrowLeft className="size-4" />
      </button>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[220px_1fr]">
        <div className="mx-auto w-full max-w-[220px] space-y-2 md:mx-0">
          <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-surface">
            {isLoading || !data?.thumbnail ? (
              <Skeleton className="size-full" />
            ) : (
              <Image
                fill
                priority
                alt={data.title}
                className="object-cover"
                sizes="220px"
                src={komikuImage(data.thumbnail, 440, 587)}
              />
            )}
          </div>

          <Link
            aria-disabled={!data?.firstChapter}
            className={cn(
              'accent-gradient flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-opacity hover:opacity-90',
              !data?.firstChapter && 'pointer-events-none opacity-50',
            )}
            href={
              data?.firstChapter
                ? komikuReadHref(data.id, data.firstChapter.id)
                : '#'
            }
          >
            <Play className="size-4 fill-current" />
            Mulai baca
          </Link>

          {isLoading && (
            <>
              <Skeleton className="h-10 rounded-xl" />
              <Skeleton className="h-10 rounded-xl" />
            </>
          )}

          {data?.latestChapter && (
            <Link
              className="flex h-10 items-center justify-center gap-2 rounded-xl bg-amber-soft text-sm font-semibold transition-colors hover:bg-amber-soft/70"
              href={komikuReadHref(data.id, data.latestChapter.id)}
            >
              <Rocket className="size-4 text-accent" />
              {data.latestChapter.name}
            </Link>
          )}

          {data && (
            <KomikuSeriesBookmarkButton
              series={{
                id: data.id,
                title: data.title,
                thumbnail: data.thumbnail,
              }}
            />
          )}
        </div>

        <div className="min-w-0 space-y-4">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-8 w-2/3 rounded-lg" />
              <Skeleton className="h-5 w-1/4 rounded-lg" />
            </div>
          ) : (
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold md:text-3xl">{data?.title}</h1>
              {data?.altTitle && data.altTitle !== data.title && (
                <p className="text-sm text-muted">{data.altTitle}</p>
              )}
              <p className="text-sm font-semibold text-accent">
                {[data?.type?.name, data?.status?.name, data?.released]
                  .filter(Boolean)
                  .join(' / ')}
              </p>
            </div>
          )}

          <dl className="grid max-w-lg grid-cols-4 gap-2">
            {isLoading
              ? Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-16 rounded-xl" />
                ))
              : stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="panel flex flex-col-reverse items-center justify-center gap-0.5 py-3"
                  >
                    <dt className="text-xs text-muted">{stat.label}</dt>
                    <dd className="text-lg font-bold text-accent">
                      {stat.value}
                    </dd>
                  </div>
                ))}
          </dl>

          {data?.author && (
            <dl className="text-sm">
              <dt className="text-xs text-muted">Author</dt>
              <dd className="font-semibold text-accent">{data.author}</dd>
            </dl>
          )}

          {isLoading ? (
            <Skeleton className="h-20 w-full rounded-lg" />
          ) : (
            data?.synopsis && (
              <div className="space-y-1">
                <p
                  className={cn(
                    'whitespace-pre-line text-sm leading-relaxed text-foreground/80',
                    !expanded && 'line-clamp-3',
                  )}
                >
                  {data.synopsis}
                </p>
                <button
                  className="text-sm font-semibold text-accent hover:underline"
                  type="button"
                  onClick={() => setExpanded((value) => !value)}
                >
                  {expanded ? 'Sembunyikan' : 'Selengkapnya'}
                </button>
              </div>
            )
          )}

          {expanded && data && data.summary.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-accent">Ringkasan</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-foreground/80">
                {data.summary.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          )}

          {tags.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <li key={`${tag.key}-${tag.id}`}>
                  <Link
                    className={cn(
                      'block rounded-md px-2.5 py-1 text-xs font-medium transition-colors hover:text-accent',
                      tag.key === 'genreutama'
                        ? 'bg-accent/15 text-accent'
                        : 'bg-amber-soft',
                    )}
                    href={komikuExploreHref({ [tag.key]: tag.id })}
                  >
                    {tag.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {data && data.previews.length > 0 && (
            <div className="no-scrollbar flex gap-2 overflow-x-auto">
              {data.previews.map((url) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={url}
                  alt="Pratinjau"
                  className="aspect-video h-28 shrink-0 rounded-lg object-cover"
                  loading="lazy"
                  src={komikuImage(url, 400, 225)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Same footprint as the chapter list, so nothing below it jumps. */
function ChaptersSkeleton() {
  return (
    <section aria-hidden className="space-y-4">
      <Skeleton className="h-7 w-48 rounded-lg" />
      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 12 }, (_, i) => (
          <Skeleton key={i} className="h-10 rounded-lg" />
        ))}
      </div>
    </section>
  );
}

function Chapters({ series }: { series: KomikuSeries }) {
  const [search, setSearch] = useState('');
  const [ascending, setAscending] = useState(false);
  const [limit, setLimit] = useState(CHAPTER_STEP);

  const readIds = useReaderSettings(
    (state) => state.history[komikuHistoryKey(series.id)] ?? EMPTY,
  );

  const term = search.trim().toLowerCase();
  const ordered = ascending ? [...series.chapters].reverse() : series.chapters;
  const matches = term
    ? ordered.filter(
        (c) => c.number.includes(term) || c.name.toLowerCase().includes(term),
      )
    : ordered;
  const visible = matches.slice(0, limit);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-bold">
          Daftar Chapter{' '}
          <span className="font-mono text-sm font-normal text-muted">
            ({series.chapters.length})
          </span>
        </h2>

        <div className="ml-auto flex w-full gap-2 sm:w-auto">
          <label className="relative min-w-0 flex-1 sm:w-56">
            <span className="sr-only">Cari chapter</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              className="h-9 w-full rounded-lg border border-border bg-(--field-background) pl-9 pr-3 text-sm outline-none placeholder:text-muted focus:border-accent"
              inputMode="numeric"
              placeholder="Cari chapter..."
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setLimit(CHAPTER_STEP);
              }}
            />
          </label>
          <button
            aria-label={
              ascending ? 'Urutkan terbaru dulu' : 'Urutkan terlama dulu'
            }
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-amber-soft px-3 text-sm font-medium hover:bg-amber-soft/70"
            type="button"
            onClick={() => setAscending((value) => !value)}
          >
            <ArrowDownUp className="size-4 text-accent" />
            {ascending ? 'Terlama' : 'Terbaru'}
          </button>
        </div>
      </div>

      {matches.length === 0 && (
        <p className="py-10 text-center text-sm text-muted">
          Chapter tidak ditemukan.
        </p>
      )}

      <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((chapter) => {
          const read = readIds.includes(String(chapter.id));

          return (
            <li key={chapter.id}>
              <Link
                className={cn(
                  'panel flex items-center justify-between gap-3 px-3 py-2.5 text-sm transition-colors hover:ring-1 hover:ring-accent/40',
                  read && 'opacity-60',
                )}
                href={komikuReadHref(series.id, chapter.id)}
              >
                <span className="truncate font-medium">{chapter.name}</span>
                <span className="shrink-0 text-xs text-muted">
                  {read ? 'Sudah dibaca' : formatKomikuDate(chapter.date)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {matches.length > visible.length && (
        <LoadMore
          isLoading={false}
          label={`Muat lainnya (${matches.length - visible.length})`}
          onPress={() => setLimit((value) => value + CHAPTER_STEP)}
        />
      )}
    </section>
  );
}
