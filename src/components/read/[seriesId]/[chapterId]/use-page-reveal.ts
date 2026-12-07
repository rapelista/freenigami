'use client';

import { useCallback, useState } from 'react';

/** Pages past the visible ones that still download in parallel. */
const LOOKAHEAD = 3;

const NONE: ReadonlySet<number> = new Set();

/**
 * Shows a chapter's pages strictly in order: a page joins the layout only
 * once every page above it has loaded (or given up). Page heights are
 * unknown until they load, so this way nothing ever sits below a page that
 * is still loading, and nothing on screen gets pushed around (no layout
 * shift), however tall or short the pages turn out. The next few pages
 * still download meanwhile, hidden, so reading isn't slowed down.
 *
 * Mark the page container with `data-pages-pending` while `complete` is
 * false: the reader automation won't treat the end of a half-revealed
 * chapter as its real end.
 */
export function usePageReveal(chapterKey: string, count: number) {
  const [state, setState] = useState({ key: chapterKey, settled: NONE });

  const settled = state.key === chapterKey ? state.settled : NONE;

  let frontier = 0;

  while (settled.has(frontier)) frontier += 1;

  const settle = useCallback(
    (index: number) =>
      setState((prev) => {
        const base = prev.key === chapterKey ? prev.settled : NONE;

        if (base.has(index)) return prev;

        return { key: chapterKey, settled: new Set(base).add(index) };
      }),
    [chapterKey],
  );

  return {
    /** Whether page `index` is in the layout yet. */
    shown: (index: number) => index <= frontier,
    /** Whether page `index` should download now. */
    eager: (index: number) => index <= frontier + LOOKAHEAD,
    settle,
    /** Every page is in the layout (also true before any are known). */
    complete: frontier >= count,
  };
}
