import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Komiku bookmarks, kept apart from the Shinigami ones: Komiku ids are
 * numbers in their own namespace, and a snapshot of title/cover is stored
 * so the bookmark page renders without refetching every series.
 */
export interface KomikuSeriesBookmark {
  id: number;
  title: string;
  thumbnail: string | null;
  addedAt: number;
}

export interface KomikuChapterBookmark {
  seriesId: number;
  seriesTitle: string;
  thumbnail: string | null;
  chapterId: number;
  chapterNumber: string;
  addedAt: number;
}

interface KomikuBookmarkStore {
  series: KomikuSeriesBookmark[];
  chapters: KomikuChapterBookmark[];
  toggleSeries: (entry: Omit<KomikuSeriesBookmark, 'addedAt'>) => void;
  toggleChapter: (entry: Omit<KomikuChapterBookmark, 'addedAt'>) => void;
}

export const useKomikuBookmarkStore = create<KomikuBookmarkStore>()(
  persist(
    (set) => ({
      series: [],
      chapters: [],
      toggleSeries: (entry) =>
        set((state) =>
          state.series.some((s) => s.id === entry.id)
            ? { series: state.series.filter((s) => s.id !== entry.id) }
            : { series: [{ ...entry, addedAt: Date.now() }, ...state.series] },
        ),
      toggleChapter: (entry) =>
        set((state) =>
          state.chapters.some((c) => c.chapterId === entry.chapterId)
            ? {
                chapters: state.chapters.filter(
                  (c) => c.chapterId !== entry.chapterId,
                ),
              }
            : {
                chapters: [
                  { ...entry, addedAt: Date.now() },
                  ...state.chapters,
                ],
              },
        ),
    }),
    { name: 'freenigami-komiku-bookmarks', version: 1 },
  ),
);

const subscribeHydration = (onChange: () => void) =>
  useKomikuBookmarkStore.persist.onFinishHydration(onChange);

/** True once the persisted bookmarks are loaded from localStorage. */
export function useKomikuBookmarksHydrated() {
  return useSyncExternalStore(
    subscribeHydration,
    () => useKomikuBookmarkStore.persist.hasHydrated(),
    () => false,
  );
}
