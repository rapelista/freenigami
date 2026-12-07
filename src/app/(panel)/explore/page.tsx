import { Suspense } from 'react';

import { Explore } from '~/components/(panel)/explore';
import { ExploreToolbar } from '~/components/(panel)/explore/toolbar';
import { KomikuExplore } from '~/components/komiku/explore';
import { SourceSwitch } from '~/components/source-switch';
import { SourceTabs, SourceTabsFallback } from '~/components/source-tabs';

export default function Page() {
  return (
    <main className="mx-auto min-h-svh max-w-6xl space-y-4 px-4 py-6">
      <h1 className="text-2xl font-bold">Daftar Komik</h1>

      <Suspense fallback={<SourceTabsFallback basePath="/explore" />}>
        <SourceTabs basePath="/explore" />

        <SourceSwitch
          komiku={<KomikuExplore />}
          shinigami={
            <>
              <ExploreToolbar />

              <Explore />
            </>
          }
        />
      </Suspense>
    </main>
  );
}
