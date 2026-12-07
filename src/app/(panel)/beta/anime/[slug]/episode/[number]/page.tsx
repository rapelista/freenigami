import { AnimeWatchView } from '~/components/anime-beta/watch-view';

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
  params: Promise<{ slug: string; number: string }>;
}) {
  const { slug, number } = await params;

  return (
    <AnimeWatchView
      // Remount per episode so the player and its state start fresh.
      key={number}
      number={decodeURIComponent(number)}
      slug={decodeURIComponent(slug)}
    />
  );
}
