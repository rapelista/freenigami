import { Suspense } from 'react';

import {
  SeriesChapters,
  SeriesChaptersFallback,
} from '~/components/(panel)/series/[seriesId]/chapters';
import { SeriesDetail } from '~/components/(panel)/series/[seriesId]/detail';

/**
 * No ids are known at build time: each page is rendered on its first visit
 * and then served statically (its data loads in the browser over tRPC).
 */
export function generateStaticParams() {
  return [];
}

export default async function Page({
  params,
}: {
  params: Promise<{ seriesId: string }>;
}) {
  const { seriesId } = await params;

  return (
    <main className="mx-auto min-h-svh max-w-6xl space-y-8 px-4 py-6">
      <Suspense>
        <SeriesDetail seriesId={seriesId} />
      </Suspense>

      <Suspense fallback={<SeriesChaptersFallback />}>
        <SeriesChapters seriesId={seriesId} />
      </Suspense>
    </main>
  );
}
