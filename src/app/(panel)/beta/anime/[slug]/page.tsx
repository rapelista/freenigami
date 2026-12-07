import { AnimeDetailView } from '~/components/anime-beta/detail';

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
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return <AnimeDetailView slug={decodeURIComponent(slug)} />;
}
