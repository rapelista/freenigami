'use client';

import { BookmarkIcon } from 'lucide-react';

import { cn } from '~/lib/utils';
import {
  useKomikuBookmarkStore,
  type KomikuChapterBookmark,
  type KomikuSeriesBookmark,
} from '~/stores/komiku-bookmark';

export function KomikuSeriesBookmarkButton({
  series,
}: {
  series: Omit<KomikuSeriesBookmark, 'addedAt'>;
}) {
  const saved = useKomikuBookmarkStore((state) =>
    state.series.some((s) => s.id === series.id),
  );
  const toggle = useKomikuBookmarkStore((state) => state.toggleSeries);

  return (
    <button
      aria-pressed={saved}
      className={cn(
        'flex h-10 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors',
        saved
          ? 'bg-accent/15 text-accent ring-1 ring-accent/40'
          : 'bg-amber-soft hover:bg-amber-soft/70',
      )}
      type="button"
      onClick={() => toggle(series)}
    >
      <BookmarkIcon className={cn('size-4', saved && 'fill-current')} />
      {saved ? 'Tersimpan' : 'Bookmark'}
    </button>
  );
}

export function KomikuChapterBookmarkButton({
  chapter,
  className,
}: {
  chapter: Omit<KomikuChapterBookmark, 'addedAt'> | null;
  className?: string;
}) {
  const saved = useKomikuBookmarkStore((state) =>
    state.chapters.some((c) => c.chapterId === chapter?.chapterId),
  );
  const toggle = useKomikuBookmarkStore((state) => state.toggleChapter);

  return (
    <button
      aria-label={saved ? 'Hapus bookmark chapter' : 'Bookmark chapter'}
      aria-pressed={saved}
      className={cn(
        'flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors disabled:opacity-50',
        saved
          ? 'bg-accent/15 text-accent'
          : 'bg-amber-soft/70 hover:bg-amber-soft',
        className,
      )}
      disabled={!chapter}
      type="button"
      onClick={() => chapter && toggle(chapter)}
    >
      <BookmarkIcon className={cn('size-4', saved && 'fill-current')} />
      <span className="max-sm:hidden">{saved ? 'Tersimpan' : 'Simpan'}</span>
    </button>
  );
}
