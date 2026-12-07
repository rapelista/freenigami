import { notFound } from 'next/navigation';

import { KomikuReader } from '~/components/komiku/reader';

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
