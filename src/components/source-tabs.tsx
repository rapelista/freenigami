'use client';

import Link from 'next/link';
import { useQueryStates } from 'nuqs';

import type { Source } from '~/lib/komiku';
import { sourceParser } from '~/lib/komiku-params';
import { cn } from '~/lib/utils';

export const SOURCE_META: ReadonlyArray<{
  id: Source;
  label: string;
  icon: string;
}> = [
  { id: 'shinigami', label: 'Shinigami', icon: '/sources/shinigami.png' },
  { id: 'komiku', label: 'Komiku', icon: '/sources/komiku.ico' },
];

/**
 * Pill links that switch a page between content sources. Switching drops
 * the other source's query params, since their filters don't overlap.
 */
export function SourceTabs({ basePath }: { basePath: string }) {
  const [{ source }] = useQueryStates(sourceParser);

  return <Tabs basePath={basePath} source={source} />;
}

/**
 * The tabs for the static HTML, before `?source` is known (the Suspense
 * fallback of `SourceTabs`): they hold their space so the page doesn't
 * jump down once it hydrates.
 */
export function SourceTabsFallback({ basePath }: { basePath: string }) {
  return <Tabs basePath={basePath} source="shinigami" />;
}

function Tabs({ basePath, source }: { basePath: string; source: Source }) {
  return (
    <nav
      aria-label="Sumber komik"
      className="no-scrollbar -mx-4 overflow-x-auto px-4"
    >
      <ul className="flex gap-1.5">
        {SOURCE_META.map((item) => {
          const active = item.id === source;

          return (
            <li key={item.id}>
              <Link
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors',
                  active
                    ? 'accent-gradient'
                    : 'bg-amber-soft/60 hover:bg-amber-soft',
                )}
                href={
                  item.id === 'shinigami'
                    ? basePath
                    : `${basePath}?source=${item.id}`
                }
                scroll={false}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt=""
                  className="size-4 rounded-[4px]"
                  height={16}
                  src={item.icon}
                  width={16}
                />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
