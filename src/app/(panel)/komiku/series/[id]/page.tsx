import { notFound } from 'next/navigation';

import { KomikuSeriesDetail } from '~/components/komiku/detail';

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
  params: Promise<{ id: string }>;
}) {
  const id = Number((await params).id);

  if (!Number.isInteger(id) || id <= 0) notFound();

  return (
    <main className="mx-auto min-h-svh max-w-6xl px-4 py-6">
      <KomikuSeriesDetail id={id} />
    </main>
  );
}
