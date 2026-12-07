import { Suspense } from 'react';

import { ChapterDetail } from '~/components/read/[seriesId]/[chapterId]/detail';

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
  params: Promise<{
    seriesId: string;
    chapterId: string;
  }>;
}) {
  const { seriesId, chapterId } = await params;

  return (
    <main className="w-full mx-auto h-full">
      <Suspense>
        <ChapterDetail chapterId={chapterId} seriesId={seriesId} />
      </Suspense>
    </main>
  );
}
