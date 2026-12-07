'use client';

import { Skeleton } from '@heroui/react';
import { BookmarkX, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { parseAsStringLiteral, useQueryStates } from 'nuqs';

import { PillTabs } from '~/components/ui/pill-tabs';
import { komikuImage, komikuReadHref, komikuSeriesHref } from '~/lib/komiku';
import {
  useKomikuBookmarkStore,
  useKomikuBookmarksHydrated,
} from '~/stores/komiku-bookmark';

/** Komiku tab of the bookmark page (`/bookmarks?source=komiku`). */
export function KomikuBookmarks() {
  const [{ type }, setParams] = useQueryStates({
    type: parseAsStringLiteral(['series', 'chapters'] as const).withDefault(
      'series',
    ),
  });

  const hydrated = useKomikuBookmarksHydrated();
  const series = useKomikuBookmarkStore((state) => state.series);
  const chapters = useKomikuBookmarkStore((state) => state.chapters);
  const toggleSeries = useKomikuBookmarkStore((state) => state.toggleSeries);
  const toggleChapter = useKomikuBookmarkStore((state) => state.toggleChapter);

  const tabs = [
    {
      id: 'series' as const,
      label: 'Series',
      suffix: series.length > 0 && <Count value={series.length} />,
    },
    {
      id: 'chapters' as const,
      label: 'Chapters',
      suffix: chapters.length > 0 && <Count value={chapters.length} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PillTabs
        items={tabs}
        label="Jenis bookmark"
        value={type}
        onChange={(value) => setParams({ type: value })}
      />

      {!hydrated ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="aspect-[3/4] rounded-xl" />
          ))}
        </div>
      ) : type === 'series' ? (
        series.length === 0 ? (
          <Empty text="Kamu belum menyimpan series Komiku." />
        ) : (
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">
            {series.map((item) => (
              <li key={item.id} className="group relative">
                <Link className="block" href={komikuSeriesHref(item.id)}>
                  <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-surface-secondary">
                    {item.thumbnail && (
                      <Image
                        fill
                        alt={item.title}
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                        sizes="(min-width: 1280px) 180px, 45vw"
                        src={komikuImage(item.thumbnail, 360, 480)}
                      />
                    )}
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm font-semibold group-hover:text-accent">
                    {item.title}
                  </p>
                </Link>
                <RemoveButton
                  label={`Hapus ${item.title} dari bookmark`}
                  onPress={() => toggleSeries(item)}
                />
              </li>
            ))}
          </ul>
        )
      ) : chapters.length === 0 ? (
        <Empty text="Kamu belum menyimpan chapter Komiku." />
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {chapters.map((item) => (
            <li key={item.chapterId} className="relative">
              <Link
                className="panel flex items-center gap-3 p-2.5 pr-12 transition-colors hover:ring-1 hover:ring-accent/40"
                href={komikuReadHref(item.seriesId, item.chapterId)}
              >
                <div className="relative aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-md bg-surface-secondary">
                  {item.thumbnail && (
                    <Image
                      fill
                      alt=""
                      className="object-cover"
                      sizes="48px"
                      src={komikuImage(item.thumbnail, 96, 128)}
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {item.seriesTitle}
                  </p>
                  <p className="text-xs text-accent">
                    Chapter {item.chapterNumber}
                  </p>
                </div>
              </Link>
              <RemoveButton
                className="top-1/2 -translate-y-1/2"
                label={`Hapus chapter ${item.chapterNumber} dari bookmark`}
                onPress={() => toggleChapter(item)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Count({ value }: { value: number }) {
  return (
    <span className="rounded-md bg-background/30 px-1.5 text-xs">{value}</span>
  );
}

function RemoveButton({
  label,
  onPress,
  className = 'top-1.5',
}: {
  label: string;
  onPress: () => void;
  className?: string;
}) {
  return (
    <button
      aria-label={label}
      className={`absolute right-1.5 flex size-8 items-center justify-center rounded-lg bg-background/80 text-accent backdrop-blur transition-colors hover:bg-background ${className}`}
      type="button"
      onClick={onPress}
    >
      <X className="size-4" />
    </button>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
      <BookmarkX className="mb-4 size-12 text-muted" />
      <h3 className="mb-2 text-xl font-semibold">Kosong</h3>
      <p className="mb-6 max-w-md text-muted">{text}</p>
      <Link
        className="accent-gradient rounded-lg px-4 py-2 text-sm font-medium"
        href="/explore?source=komiku"
      >
        Jelajahi Komiku
      </Link>
    </div>
  );
}
