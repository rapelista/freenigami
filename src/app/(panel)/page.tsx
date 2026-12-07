import { Suspense } from 'react';

import { Hero } from '~/components/(panel)/hero';
import { Latest, LatestFallback } from '~/components/(panel)/latest';
import {
  Recommendation,
  RecommendationFallback,
} from '~/components/(panel)/recommendation';
import { KomikuHome } from '~/components/komiku/home';
import { SourceSwitch } from '~/components/source-switch';
import { SourceTabs, SourceTabsFallback } from '~/components/source-tabs';

export default function Home() {
  const shinigami = (
    <>
      <Hero />

      <Suspense fallback={<RecommendationFallback />}>
        <Recommendation />
      </Suspense>

      <Suspense fallback={<LatestFallback />}>
        <Latest />
      </Suspense>
    </>
  );

  return (
    <main className="mx-auto min-h-svh max-w-6xl space-y-10 px-4 py-4 md:py-6">
      <h1 className="sr-only">Freenigami — baca komik terbaru</h1>

      <Suspense fallback={<SourceTabsFallback basePath="/" />}>
        <SourceTabs basePath="/" />
      </Suspense>

      <Suspense fallback={shinigami}>
        <SourceSwitch komiku={<KomikuHome />} shinigami={shinigami} />
      </Suspense>
    </main>
  );
}
