import { notFound } from 'next/navigation';

import { KomikuReader } from '~/components/komiku/reader';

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
  params: Promise<{ seriesId: string; chapterId: string }>;
}) {
  const { seriesId, chapterId } = await params;
  const series = Number(seriesId);
  const chapter = Number(chapterId);

  if (!(series > 0) || !(chapter > 0)) notFound();

  return <KomikuReader chapterId={chapter} seriesId={series} />;
}
