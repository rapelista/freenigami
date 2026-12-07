/* eslint-disable @next/next/no-img-element */

'use client';

import { Skeleton } from '@heroui/react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  List,
  Pause,
  Play,
  Search,
  Settings2,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import {
  createScrollUpWatcher,
  FocusModeButton,
  handleReaderTap,
} from '~/components/read/[seriesId]/[chapterId]/focus-mode';
import { SettingsSheet } from '~/components/read/[seriesId]/[chapterId]/settings-sheet';
import { usePageReveal } from '~/components/read/[seriesId]/[chapterId]/use-page-reveal';
import { useReaderAutomation } from '~/components/read/[seriesId]/[chapterId]/use-reader-automation';
import { BottomSheet } from '~/components/ui/bottom-sheet';
import {
  formatKomikuDate,
  komikuHistoryKey,
  komikuReadHref,
  komikuSeriesHref,
  type KomikuChapter,
  type KomikuChapterLink,
} from '~/lib/komiku';
import { cn } from '~/lib/utils';
import { useReaderSettings } from '~/stores/reader';
import { trpc } from '~/trpc/client';

import { KomikuChapterBookmarkButton } from './bookmark';

const EMPTY: string[] = [];

export function KomikuReader({
  seriesId,
  chapterId,
}: {
  seriesId: number;
  chapterId: number;
}) {
  const topBarRef = useRef<HTMLElement>(null);
  const bottomBarRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(true);
  const [listOpen, setListOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const {
    data: chapter,
    isLoading,
    isError,
    refetch,
  } = useQuery(trpc.komiku.chapter.queryOptions({ id: chapterId }));
  const reveal = usePageReveal(
    String(chapterId),
    chapter?.images.length ?? 0,
  );
  // Only needed for the chapter list; usually cached from the detail page.
  const { data: series } = useQuery({
    ...trpc.komiku.series.queryOptions({ id: seriesId }),
    enabled: listOpen,
  });

  const title = chapter?.series?.title ?? series?.title ?? ' ';
  const nextHref = chapter?.next
    ? komikuReadHref(seriesId, chapter.next.id)
    : null;
  const prevHref = chapter?.prev
    ? komikuReadHref(seriesId, chapter.prev.id)
    : null;

  const { autoScrolling, toggleAutoScroll, countdown, cancelAdvance } =
    useReaderAutomation({
      chapterId: String(chapterId),
      ready: !!chapter,
      nextHref,
      paused: listOpen || settingsOpen,
    });

  const queryClient = useQueryClient();

  useEffect(() => {
    for (const link of [chapter?.next, chapter?.prev]) {
      if (link) {
        queryClient.prefetchQuery(
          trpc.komiku.chapter.queryOptions({ id: link.id }),
        );
      }
    }
  }, [chapter?.next, chapter?.prev, queryClient]);

  const markRead = useReaderSettings((state) => state.markRead);

  useEffect(() => {
    markRead(komikuHistoryKey(seriesId), String(chapterId));
  }, [seriesId, chapterId, markRead]);

  const [openedChapterId, setOpenedChapterId] = useState(chapterId);

  if (openedChapterId !== chapterId) {
    setOpenedChapterId(chapterId);
    setVisible(true);
  }

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target as Node;

      if (
        topBarRef.current?.contains(target) ||
        bottomBarRef.current?.contains(target) ||
        (target instanceof Element &&
          target.closest('a, button, input, [role="dialog"]'))
      ) {
        return;
      }

      handleReaderTap(event, setVisible);
    };

    const scrolledUp = createScrollUpWatcher();
    let lastScrollY = window.scrollY;

    const handleScroll = () => {
      const y = window.scrollY;
      const swipedUp = scrolledUp(y);
      const nearBottom =
        window.innerHeight + y >= document.documentElement.scrollHeight - 200;

      if (nearBottom || y < 80 || swipedUp) setVisible(true);
      else if (y > lastScrollY + 4) setVisible(false);

      lastScrollY = y;
    };

    window.addEventListener('click', handleClick);
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('click', handleClick);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const bookmark = chapter
    ? {
        seriesId,
        seriesTitle: title,
        thumbnail: chapter.series?.thumbnail ?? null,
        chapterId,
        chapterNumber: chapter.number,
      }
    : null;

  const navButton =
    'flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors max-sm:px-2.5';
  const softButton = 'bg-amber-soft/70 hover:bg-amber-soft';

  return (
    <div className="relative min-h-svh bg-background">
      <header
        ref={topBarRef}
        className={cn(
          // Floats 8px below the top edge: a bar touching it makes iOS 26 Safari
          // paint a solid status-bar area instead of its see-through glass.
          'fixed inset-x-2 top-2 z-40 mx-auto max-w-6xl rounded-2xl border border-border bg-background/90 backdrop-blur transition-all duration-300',
          !visible && '-translate-y-[calc(100%+1rem)] opacity-0',
        )}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3">
          <Link
            aria-label="Kembali ke detail komik"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-soft/70 text-accent hover:bg-amber-soft"
            href={komikuSeriesHref(seriesId)}
          >
            <ArrowLeft className="size-4" />
          </Link>

          <div className="ml-1 min-w-0 flex-1">
            <Link
              className="block truncate text-sm font-semibold hover:text-accent"
              href={komikuSeriesHref(seriesId)}
            >
              {title}
            </Link>
            <p className="flex items-center gap-1.5 text-xs text-muted">
              {/* Source marker so it's clear this chapter comes from Komiku. */}
              <img
                alt=""
                className="size-3 rounded-[3px]"
                src="/sources/komiku.ico"
              />
              {chapter?.name ?? ' '}
            </p>
          </div>

          <KomikuChapterBookmarkButton chapter={bookmark} />

          <button
            aria-label="Pengaturan baca"
            className={cn(navButton, softButton, 'h-9 px-2.5')}
            type="button"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings2 className="size-4" />
          </button>
        </div>
      </header>

      <main
        className="mx-auto w-full max-w-[720px] pb-28 pt-[4.5rem]"
        data-pages-pending={reveal.complete ? undefined : ''}
      >
        {isLoading && (
          <div className="space-y-1">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="aspect-[3/4] w-full rounded-none" />
            ))}
          </div>
        )}

        {isError && (
          <div className="flex flex-col items-center gap-3 py-32 text-center">
            <p className="font-semibold">
              Chapter tidak bisa dimuat dari Komiku
            </p>
            <button
              className="accent-gradient rounded-lg px-4 py-2 text-sm font-medium"
              type="button"
              onClick={() => refetch()}
            >
              Coba lagi
            </button>
          </div>
        )}

        {chapter?.images.map((src, index) => (
          <Page
            key={src}
            eager={reveal.eager(index)}
            index={index}
            servers={chapter.servers}
            shown={reveal.shown(index)}
            src={src}
            onSettled={reveal.settle}
          />
        ))}

        {chapter && reveal.complete && (
          <EndCard chapter={chapter} seriesId={seriesId} />
        )}
      </main>

      {countdown !== null && (
        <div
          aria-live="polite"
          className="fixed inset-x-0 bottom-20 z-40 flex justify-center px-3"
        >
          <div className="flex items-center gap-3 rounded-xl border border-border bg-background/95 py-2 pl-4 pr-2 text-sm shadow-2xl shadow-black/60 backdrop-blur">
            <span>
              Lanjut ke chapter berikutnya dalam{' '}
              <span className="font-semibold text-accent">{countdown}</span> dtk
            </span>
            <button
              className="h-8 rounded-lg bg-amber-soft px-3 font-medium hover:bg-amber-soft/70"
              type="button"
              onClick={cancelAdvance}
            >
              Batal
            </button>
          </div>
        </div>
      )}

      <nav
        ref={bottomBarRef}
        aria-label="Navigasi chapter"
        className={cn(
          'pointer-events-none fixed inset-x-0 bottom-4 z-40 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 transition-all duration-300',
          !visible && 'translate-y-3 opacity-0',
        )}
      >
        <div
          className={cn(
            'col-start-2 flex items-center gap-1.5 rounded-2xl border border-border bg-background/90 p-1.5 shadow-(--bottom-bar-shadow) backdrop-blur',
            visible && 'pointer-events-auto',
          )}
        >
          {prevHref ? (
            <Link
              aria-label="Chapter sebelumnya"
              className={cn(navButton, softButton)}
              href={prevHref}
            >
              <ChevronLeft className="size-4" />
              <span className="max-md:hidden">Sebelumnya</span>
            </Link>
          ) : (
            <span
              aria-disabled
              aria-label="Chapter sebelumnya"
              className={cn(navButton, 'bg-amber-soft/40 text-muted')}
            >
              <ChevronLeft className="size-4" />
              <span className="max-md:hidden">Sebelumnya</span>
            </span>
          )}

          <button
            aria-haspopup="dialog"
            className={cn(navButton, softButton)}
            type="button"
            onClick={() => setListOpen(true)}
          >
            <List className="size-4 text-accent" />
            {chapter ? `Ch. ${chapter.number}` : 'Chapter'}
          </button>

          <button
            aria-label={autoScrolling ? 'Jeda autoscroll' : 'Mulai autoscroll'}
            aria-pressed={autoScrolling}
            className={cn(
              navButton,
              autoScrolling ? 'bg-accent/20 text-accent' : softButton,
            )}
            type="button"
            onClick={() => {
              if (!autoScrolling) setVisible(false);
              toggleAutoScroll();
            }}
          >
            {autoScrolling ? (
              <Pause className="size-4 fill-current" />
            ) : (
              <Play className="size-4" />
            )}
            <span className="max-sm:hidden">
              {autoScrolling ? 'Jeda' : 'Auto'}
            </span>
          </button>

          {nextHref ? (
            <Link
              aria-label="Chapter selanjutnya"
              className={cn(navButton, 'accent-gradient font-semibold')}
              href={nextHref}
            >
              <span className="max-md:hidden">Selanjutnya</span>
              <ChevronRight className="size-4" />
            </Link>
          ) : (
            <span
              aria-disabled
              aria-label="Chapter selanjutnya"
              className={cn(navButton, 'bg-accent/20 text-muted')}
            >
              <span className="max-md:hidden">Selanjutnya</span>
              <ChevronRight className="size-4" />
            </span>
          )}
        </div>

        <FocusModeButton
          className={visible ? 'pointer-events-auto' : undefined}
          onEnable={() => setVisible(false)}
        />
      </nav>

      <ChapterListSheet
        chapterId={chapterId}
        chapters={series?.chapters}
        isOpen={listOpen}
        seriesId={seriesId}
        onOpenChange={setListOpen}
      />

      <SettingsSheet isOpen={settingsOpen} onOpenChange={setSettingsOpen} />
    </div>
  );
}

/**
 * A page image that falls back to the other `chapter.server` hosts,
 * revealed in order by `usePageReveal`. While it is the page being waited
 * on it shows as a 3:4 placeholder (like the skeleton).
 */
function Page({
  src,
  servers,
  index,
  shown,
  eager,
  onSettled,
}: {
  src: string;
  servers: string[];
  index: number;
  shown: boolean;
  eager: boolean;
  onSettled: (index: number) => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);

  const candidates = [
    src,
    ...servers
      .map((host) => {
        try {
          const url = new URL(src);

          url.host = new URL(host).host;

          return url.toString();
        } catch {
          return null;
        }
      })
      .filter((url): url is string => !!url && url !== src),
  ];

  const settled = loaded || attempt >= candidates.length;

  return (
    <img
      alt={`Halaman ${index + 1}`}
      className={cn(
        'block w-full select-none',
        !shown && 'hidden',
        !settled && 'aspect-[3/4] bg-surface-secondary',
      )}
      decoding="async"
      fetchPriority={index === 0 ? 'high' : 'auto'}
      loading={eager ? 'eager' : 'lazy'}
      src={candidates[Math.min(attempt, candidates.length - 1)]}
      onError={() => {
        // Out of hosts: give up on this page so the ones below can show.
        if (attempt + 1 >= candidates.length) onSettled(index);
        setAttempt((value) => value + 1);
      }}
      onLoad={() => {
        setLoaded(true);
        onSettled(index);
      }}
    />
  );
}

function EndCard({
  chapter,
  seriesId,
}: {
  chapter: KomikuChapter;
  seriesId: number;
}) {
  return (
    <section className="panel mx-3 mt-6 space-y-4 p-5 text-center">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">
          Selesai baca
        </p>
        <p className="text-lg font-bold">{chapter.name}</p>
        {!chapter.next && (
          <p className="text-sm text-muted">
            Belum ada lanjutannya. Bookmark biar gampang cek update.
          </p>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {chapter.next && (
          <Link
            className="accent-gradient flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold"
            href={komikuReadHref(seriesId, chapter.next.id)}
          >
            Chapter {chapter.next.number}
            <ChevronRight className="size-4" />
          </Link>
        )}

        <Link
          className="flex h-10 items-center gap-1.5 rounded-xl bg-amber-soft/70 px-4 text-sm font-medium hover:bg-amber-soft"
          href={komikuSeriesHref(seriesId)}
        >
          <BookOpen className="size-4 text-accent" />
          Lihat Komik
        </Link>
      </div>
    </section>
  );
}

function ChapterListSheet({
  seriesId,
  chapterId,
  chapters,
  isOpen,
  onOpenChange,
}: {
  seriesId: number;
  chapterId: number;
  chapters?: KomikuChapterLink[];
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}) {
  const [search, setSearch] = useState('');
  const readIds = useReaderSettings(
    (state) => state.history[komikuHistoryKey(seriesId)] ?? EMPTY,
  );

  const term = search.trim().toLowerCase();
  const matches = (chapters ?? []).filter(
    (c) =>
      !term || c.number.includes(term) || c.name.toLowerCase().includes(term),
  );

  // Jump the list to the current chapter when it opens.
  const currentRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (isOpen && chapters) {
      requestAnimationFrame(() =>
        currentRef.current?.scrollIntoView({ block: 'center' }),
      );
    }
  }, [isOpen, chapters]);

  return (
    <BottomSheet
      aside={
        chapters && (
          <span className="self-center font-mono text-xs text-muted">
            {chapters.length} chapter
          </span>
        )
      }
      closeLabel="Tutup daftar chapter"
      isOpen={isOpen}
      title="Daftar Chapter"
      onOpenChange={onOpenChange}
    >
      <div className="px-4 pb-3">
        <label className="relative block">
          <span className="sr-only">Cari chapter</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            className="h-10 w-full rounded-lg border border-border bg-(--field-background) pl-9 pr-3 text-sm outline-none placeholder:text-muted focus:border-accent"
            inputMode="numeric"
            placeholder="Cari chapter..."
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-[max(env(safe-area-inset-bottom),12px)]">
        {!chapters &&
          Array.from({ length: 8 }, (_, i) => (
            <li
              key={i}
              className="mx-2 my-1 h-11 animate-pulse rounded-lg bg-surface"
            />
          ))}

        {chapters && matches.length === 0 && (
          <li className="py-10 text-center text-sm text-muted">
            Chapter tidak ditemukan.
          </li>
        )}

        {matches.map((c) => {
          const isCurrent = c.id === chapterId;
          const isRead = !isCurrent && readIds.includes(String(c.id));

          return (
            <li key={c.id} ref={isCurrent ? currentRef : undefined}>
              <Link
                aria-current={isCurrent ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-2.5 py-2 transition-colors hover:bg-surface',
                  isCurrent && 'bg-surface-secondary',
                  isRead && 'bg-amber-soft/60',
                )}
                href={komikuReadHref(seriesId, c.id)}
                onClick={() => onOpenChange(false)}
              >
                <span
                  className={cn(
                    'w-10 shrink-0 font-mono text-xs text-muted',
                    isCurrent && 'text-accent',
                  )}
                >
                  {c.number}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      'block truncate text-sm',
                      isCurrent && 'font-semibold text-accent',
                    )}
                  >
                    {c.name}
                  </span>
                  <span className="block text-xs text-muted">
                    {formatKomikuDate(c.date)}
                  </span>
                </span>
                {(isCurrent || isRead) && (
                  <span
                    className={cn(
                      'shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold',
                      isCurrent
                        ? 'bg-accent/20 text-accent'
                        : 'bg-surface-tertiary text-muted',
                    )}
                  >
                    {isCurrent ? 'Dibaca' : 'Sudah dibaca'}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </BottomSheet>
  );
}
