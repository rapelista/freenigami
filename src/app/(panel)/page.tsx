import { Suspense } from 'react';

import { Hero } from '~/components/(panel)/hero';
import { Latest } from '~/components/(panel)/latest';
import { Recommendation } from '~/components/(panel)/recommendation';
import { KomikuHome } from '~/components/komiku/home';
import { SourceSwitch } from '~/components/source-switch';
import { SourceTabs } from '~/components/source-tabs';

export default function Home() {
  const shinigami = (
    <>
      <Hero />

      <Suspense>
        <Recommendation />
      </Suspense>

      <Suspense>
        <Latest />
      </Suspense>
    </>
  );

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-4 md:py-6">
      <h1 className="sr-only">Freenigami — baca komik terbaru</h1>

      <Suspense>
        <SourceTabs basePath="/" />
      </Suspense>

      <Suspense fallback={shinigami}>
        <SourceSwitch komiku={<KomikuHome />} shinigami={shinigami} />
      </Suspense>
    </main>
  );
}
