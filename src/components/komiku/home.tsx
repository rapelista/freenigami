'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query';
import {
  ChevronRight,
  Flame,
  Layers,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { parseAsStringLiteral, useQueryStates } from 'nuqs';

import { CoverFlow } from '~/components/(panel)/hero';
import { Carousel, CarouselItem } from '~/components/ui/carousel';
import { LoadMore } from '~/components/ui/load-more';
import { PillTabs } from '~/components/ui/pill-tabs';
import { countryFlag } from '~/lib/format';
import {
  komikuExploreHref,
  komikuImage,
  komikuSeriesHref,
  type KomikuCard,
  type KomikuRow,
} from '~/lib/komiku';
import { trpc } from '~/trpc/client';

import {
  KomikuPosterCard,
  KomikuUpdateCard,
  PosterSkeleton,
  UpdateCardSkeleton,
} from './card';

const TYPES = ['manga', 'manhwa', 'manhua'] as const;
const TYPE_TABS = [
  { id: 'manhwa', label: 'Manhwa', prefix: countryFlag('KR') },
  { id: 'manhua', label: 'Manhua', prefix: countryFlag('CN') },
  { id: 'manga', label: 'Manga', prefix: countryFlag('JP') },
] as const;

/** Beranda for the Komiku source (`/?source=komiku`). */
export function KomikuHome() {
  const home = useQuery(trpc.komiku.home.queryOptions());

  if (home.isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-center">
        <TriangleAlert className="size-8 text-accent" />
        <p className="font-semibold">Beranda Komiku tidak bisa dimuat</p>
        <button
          className="accent-gradient mt-2 rounded-lg px-4 py-2 text-sm font-medium"
          type="button"
          onClick={() => home.refetch()}
        >
          Coba lagi
        </button>
      </div>
    );
  }

  const trending = home.data?.trending ?? [];

  return (
    <>
      <CoverFlow
        isLoading={home.isLoading}
        items={trending.map((series) => ({
          id: series.id,
          title: series.title,
          image: komikuImage(series.thumbnail, 400, 534),
          backdrop: komikuImage(series.cover, 480, 270) || undefined,
          href: komikuSeriesHref(series.id),
          rating: series.score,
        }))}
        label="Trending di Komiku"
      />

      <Popular />

      <Row icon={Flame} isLoading={home.isLoading} row={home.data?.hot} />

      <Row
        icon={Sparkles}
        isLoading={home.isLoading}
        row={home.data?.recommendation}
        title="Wajib Dibaca"
      />

      <Updates />

      {home.data?.rows.map((row) => (
        <Row key={row.key} icon={Layers} isLoading={false} row={row} />
      ))}
    </>
  );
}

function SectionHeader({
  title,
  icon: Icon,
  href,
}: {
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  href?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        {Icon && <Icon className="size-5 text-accent" />}
        {title}
      </h2>
      {href && (
        <Link
          className="flex items-center gap-0.5 text-sm font-medium text-accent hover:text-amber-deep"
          href={href}
        >
          Lihat semua
          <ChevronRight className="size-4" />
        </Link>
      )}
    </div>
  );
}

function PosterCarousel({
  label,
  items,
  isLoading,
  ranked,
}: {
  label: string;
  items: KomikuCard[];
  isLoading: boolean;
  ranked?: boolean;
}) {
  return (
    <Carousel label={label}>
      {isLoading
        ? Array.from({ length: 6 }, (_, i) => (
            <CarouselItem key={i}>
              <PosterSkeleton />
            </CarouselItem>
          ))
        : items.map((series, index) => (
            <CarouselItem key={series.id}>
              <KomikuPosterCard
                rank={ranked ? index + 1 : undefined}
                series={series}
              />
            </CarouselItem>
          ))}
    </Carousel>
  );
}

function Row({
  row,
  isLoading,
  icon,
  title,
}: {
  row?: KomikuRow | null;
  isLoading: boolean;
  icon?: React.ComponentType<{ className?: string }>;
  title?: string;
}) {
  if (!isLoading && !row) return null;

  const heading = title ?? row?.title ?? ' ';

  return (
    <section className="space-y-4">
      <SectionHeader
        href={row?.query ? komikuExploreHref(row.query) : undefined}
        icon={icon}
        title={heading}
      />
      <PosterCarousel
        isLoading={isLoading}
        items={row?.items ?? []}
        label={heading}
      />
    </section>
  );
}

/**
 * Stand-in for komiku.org's daily/weekly ranking, which the API doesn't
 * expose: the most popular series per type.
 */
function Popular() {
  const [{ popular }, setParams] = useQueryStates({
    popular: parseAsStringLiteral(TYPES).withDefault('manhwa'),
  });

  const { data, isLoading } = useQuery({
    ...trpc.komiku.list.queryOptions({ orderby: 'popular', tipe: popular }),
    placeholderData: keepPreviousData,
  });

  return (
    <section className="space-y-4">
      <SectionHeader
        href={komikuExploreHref({ orderby: 'popular', tipe: popular })}
        icon={Flame}
        title="Populer"
      />
      <PillTabs
        items={TYPE_TABS}
        label="Tipe populer"
        value={popular}
        onChange={(value) => setParams({ popular: value })}
      />
      <PosterCarousel
        ranked
        isLoading={isLoading}
        items={data?.items ?? []}
        label="Komik populer"
      />
    </section>
  );
}

/** Cards per "Muat lainnya"; divisible by every grid column count. */
const UPDATE_BATCH = 24;

const UPDATE_TABS = [{ id: 'all', label: 'Semua' }, ...TYPE_TABS] as const;

function Updates() {
  const [{ update }, setParams] = useQueryStates({
    update: parseAsStringLiteral(['all', ...TYPES] as const).withDefault('all'),
  });

  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useInfiniteQuery(
      trpc.komiku.list.infiniteQueryOptions(
        {
          orderby: 'modified',
          tipe: update === 'all' ? undefined : update,
        },
        {
          initialCursor: 1,
          getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
        },
      ),
    );

  // Page-based paging can repeat a series that got updated between loads.
  const seen = new Set<number>();
  const items =
    data?.pages
      .flatMap((page) => page.items)
      .filter((series) => !seen.has(series.id) && seen.add(series.id)) ?? [];

  // The API pages by 15, which leaves a ragged last row in a 6-column grid.
  // Show whole batches of UPDATE_BATCH instead, fetching as many API pages
  // as that takes; the extra items wait for the next "Muat lainnya".
  const [target, setTarget] = useState(UPDATE_BATCH);
  const [targetTab, setTargetTab] = useState(update);

  if (targetTab !== update) {
    setTargetTab(update);
    setTarget(UPDATE_BATCH);
  }

  const needsMore = items.length < target && !!hasNextPage;

  useEffect(() => {
    if (needsMore && !isFetchingNextPage) fetchNextPage();
  }, [needsMore, isFetchingNextPage, fetchNextPage]);

  // Until the source runs out, never show a partial batch.
  const visible = hasNextPage
    ? items.slice(
        0,
        Math.floor(Math.min(items.length, target) / UPDATE_BATCH) *
          UPDATE_BATCH,
      )
    : items;
  const canLoadMore = !!hasNextPage || items.length > target;

  return (
    <section className="space-y-4">
      <SectionHeader
        href={komikuExploreHref(update === 'all' ? null : { tipe: update })}
        title="Update Terbaru"
      />
      <PillTabs
        items={UPDATE_TABS}
        label="Update terbaru"
        value={update}
        onChange={(value) => setParams({ update: value })}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {visible.map((series) => (
          <KomikuUpdateCard key={series.id} series={series} />
        ))}
        {(isLoading || (needsMore && visible.length < target)) &&
          Array.from({ length: target - visible.length }, (_, i) => (
            <UpdateCardSkeleton key={`skeleton-${i}`} />
          ))}
      </div>

      {canLoadMore && (
        <LoadMore
          isLoading={needsMore}
          onPress={() => setTarget((value) => value + UPDATE_BATCH)}
        />
      )}
    </section>
  );
}
