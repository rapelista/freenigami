'use client';

import { useQueryStates } from 'nuqs';

import { sourceParser } from '~/lib/komiku-params';

/**
 * Picks the Shinigami or Komiku version of a page from `?source=`, read in
 * the browser so the page itself stays static (reading `searchParams` on
 * the server would render it on every request).
 *
 * Wrap it in `<Suspense fallback={shinigami}>`: the static HTML then shows
 * the default (Shinigami) version, and the right one renders on hydration.
 */
export function SourceSwitch({
  shinigami,
  komiku,
}: {
  shinigami: React.ReactNode;
  komiku: React.ReactNode;
}) {
  const [{ source }] = useQueryStates(sourceParser);

  return source === 'komiku' ? komiku : shinigami;
}
