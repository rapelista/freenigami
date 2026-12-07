import { Suspense } from 'react';

import { Hero } from '~/components/(panel)/hero';
import { Latest } from '~/components/(panel)/latest';
import { Recommendation } from '~/components/(panel)/recommendation';
import { KomikuHome } from '~/components/komiku/home';
import { SourceTabs } from '~/components/source-tabs';

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ source?: string }>;
}) {
  const { source } = await searchParams;

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-4 md:py-6">
      <h1 className="sr-only">Freenigami — baca komik terbaru</h1>

      <Suspense>
        <SourceTabs basePath="/" />
      </Suspense>

      {source === 'komiku' ? (
        <Suspense>
          <KomikuHome />
        </Suspense>
      ) : (
        <>
          <Hero />

          <Suspense>
            <Recommendation />
          </Suspense>

          <Suspense>
            <Latest />
          </Suspense>
        </>
      )}
    </main>
  );
}
