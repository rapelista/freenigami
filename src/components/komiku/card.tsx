'use client';

import { Skeleton } from '@heroui/react';
import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import {
  komikuImage,
  komikuReadHref,
  komikuSeriesHref,
  type KomikuCard,
} from '~/lib/komiku';
import { cn } from '~/lib/utils';
import { trpc } from '~/trpc/client';

function usePrefetchSeries() {
  const queryClient = useQueryClient();

  return (id: number) =>
    queryClient.prefetchQuery(trpc.komiku.series.queryOptions({ id }));
}

export function KomikuCover({
  series,
  sizes,
  className,
  priority,
}: {
  series: Pick<KomikuCard, 'title' | 'thumbnail' | 'score'> &
    Partial<Pick<KomikuCard, 'type'>>;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div
      className={cn(
        'relative aspect-[3/4] overflow-hidden bg-surface-secondary',
        className,
      )}
    >
      {series.thumbnail ? (
        <Image
          fill
          alt={series.title}
          className="object-cover transition-transform duration-300 group-hover:scale-105"
          priority={priority}
          sizes={sizes}
          src={komikuImage(series.thumbnail, 360, 480)}
        />
      ) : (
        <div className="flex size-full items-center justify-center bg-linear-to-br from-amber-soft via-surface-secondary to-surface">
          <BookOpen className="size-8 text-accent/40" />
        </div>
      )}
      {series.score !== null && (
        <span className="absolute right-1.5 top-1.5 flex items-center gap-0.5 rounded-md bg-background/75 px-1.5 py-0.5 text-xs font-semibold backdrop-blur">
          <Star className="size-3 fill-accent text-accent" />
          {series.score.toFixed(1)}
        </span>
      )}
      {series.type && (
        <span className="absolute bottom-1.5 left-1.5 rounded-md bg-background/75 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide backdrop-blur">
          {series.type}
        </span>
      )}
    </div>
  );
}

/** Portrait card for carousels: cover, title and "Konsep · Tipe". */
export function KomikuPosterCard({
  series,
  rank,
}: {
  series: KomikuCard;
  /** Shows a big rank number next to the title (Populer). */
  rank?: number;
}) {
  const prefetch = usePrefetchSeries();
  const meta = [
    series.concept,
    series.latestChapter && `Ch. ${series.latestChapter.number}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Link
      className="group block"
      href={komikuSeriesHref(series.id)}
      onPointerEnter={() => prefetch(series.id)}
    >
      <KomikuCover
        className="rounded-xl"
        series={series}
        sizes="(min-width: 1024px) 180px, 40vw"
      />

      <div className="mt-2 flex gap-2">
        {rank !== undefined && (
          <span className="text-2xl font-bold leading-none text-accent">
            {rank}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold group-hover:text-accent">
            {series.title}
          </p>
          {meta && <p className="truncate text-xs text-muted">{meta}</p>}
        </div>
      </div>
    </Link>
  );
}

/** Grid card for "Update Terbaru": cover, title and a latest-chapter button. */
export function KomikuUpdateCard({ series }: { series: KomikuCard }) {
  const prefetch = usePrefetchSeries();
  const queryClient = useQueryClient();
  const latest = series.latestChapter;

  return (
    <article className="flex flex-col overflow-hidden rounded-xl bg-surface">
      <Link
        className="group"
        href={komikuSeriesHref(series.id)}
        onPointerEnter={() => prefetch(series.id)}
      >
        <KomikuCover series={series} sizes="(min-width: 1024px) 200px, 45vw" />

        <h3 className="line-clamp-2 min-h-10 px-2.5 pt-2.5 text-sm font-semibold leading-5 group-hover:text-accent">
          {series.title}
        </h3>
        {series.concept && (
          <p className="truncate px-2.5 pt-0.5 text-xs text-muted">
            {series.concept}
          </p>
        )}
      </Link>

      <div className="mt-auto p-2.5">
        {latest ? (
          <Link
            className="flex items-center justify-between gap-2 rounded-lg bg-linear-to-r from-amber-soft to-surface-secondary px-2 py-1.5 text-xs transition-colors hover:text-accent"
            href={komikuReadHref(series.id, latest.id)}
            onPointerEnter={() =>
              queryClient.prefetchQuery(
                trpc.komiku.chapter.queryOptions({ id: latest.id }),
              )
            }
          >
            <span className="truncate font-medium">
              Chapter {latest.number}
            </span>
            {series.updatedAgo && (
              <span className="shrink-0 text-muted">
                {series.updatedAgo.replace(/ lalu$/, '')}
              </span>
            )}
          </Link>
        ) : (
          <span className="block rounded-lg bg-surface-secondary px-2 py-1.5 text-xs text-muted">
            Belum ada chapter
          </span>
        )}
      </div>
    </article>
  );
}

/** Horizontal card for the explore list, matching the Freenigami explore. */
export function KomikuListCard({ series }: { series: KomikuCard }) {
  const prefetch = usePrefetchSeries();

  return (
    <Link
      className="panel group flex gap-3 p-3 transition-colors hover:ring-1 hover:ring-accent/40"
      href={komikuSeriesHref(series.id)}
      onPointerEnter={() => prefetch(series.id)}
    >
      <KomikuCover
        className="w-24 shrink-0 rounded-lg"
        series={{ ...series, type: null }}
        sizes="96px"
      />

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="truncate font-semibold group-hover:text-accent">
          {series.title}
        </h2>
        {series.altTitle && series.altTitle !== series.title && (
          <p className="truncate text-xs text-muted">{series.altTitle}</p>
        )}

        <p className="text-xs text-muted">
          {[series.type, series.concept, series.status]
            .filter(Boolean)
            .join(' · ')}
        </p>

        {series.latestChapter && (
          <p className="mt-auto text-xs">
            <span className="font-semibold text-accent">
              Chapter {series.latestChapter.number}
            </span>
            {series.updatedAgo && (
              <span className="text-muted"> · {series.updatedAgo}</span>
            )}
          </p>
        )}
      </div>
    </Link>
  );
}

export function PosterSkeleton() {
  return (
    <>
      <Skeleton className="aspect-[3/4] w-full rounded-xl" />
      <Skeleton className="mt-2 h-4 w-3/4 rounded-md" />
    </>
  );
}

export function UpdateCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl bg-surface">
      <Skeleton className="aspect-[3/4] w-full rounded-none" />
      <div className="space-y-2 p-2.5">
        <Skeleton className="h-4 w-3/4 rounded-md" />
        <Skeleton className="h-7 w-full rounded-md" />
      </div>
    </div>
  );
}

export function ListCardSkeleton() {
  return (
    <div className="panel flex gap-3 p-3">
      <Skeleton className="aspect-[3/4] w-24 shrink-0 rounded-lg" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-5 w-2/3 rounded-md" />
        <Skeleton className="h-4 w-1/3 rounded-md" />
        <Skeleton className="h-4 w-1/4 rounded-md" />
      </div>
    </div>
  );
}
