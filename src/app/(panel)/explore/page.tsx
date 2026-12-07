import { Suspense } from 'react';

import { Explore } from '~/components/(panel)/explore';
import { ExploreToolbar } from '~/components/(panel)/explore/toolbar';
import { KomikuExplore } from '~/components/komiku/explore';
import { SourceTabs } from '~/components/source-tabs';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ source?: string }>;
}) {
  const { source } = await searchParams;

  return (
    <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <h1 className="text-2xl font-bold">Daftar Komik</h1>

      <Suspense>
        <SourceTabs basePath="/explore" />

        {source === 'komiku' ? (
          <KomikuExplore />
        ) : (
          <>
            <ExploreToolbar />

            <Explore />
          </>
        )}
      </Suspense>
    </main>
  );
}
