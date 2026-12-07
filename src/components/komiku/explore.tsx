'use client';

import { Dropdown, Label } from '@heroui/react';
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query';
import {
  ArrowUpDown,
  Search,
  SearchX,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { useState } from 'react';
import { useDebounceValue } from 'usehooks-ts';

import { LoadMore } from '~/components/ui/load-more';
import {
  KOMIKU_FILTER_KEYS,
  KOMIKU_SORT_OPTIONS,
  type KomikuFilterKey,
  type KomikuTermOption,
} from '~/lib/komiku';
import { komikuExploreParsers } from '~/lib/komiku-params';
import { cn } from '~/lib/utils';
import { trpc } from '~/trpc/client';

import { KomikuListCard, ListCardSkeleton } from './card';

const FILTER_LABEL: Record<KomikuFilterKey, string> = {
  tipe: 'Tipe',
  statusmanga: 'Status',
  genreutama: 'Konsep',
  genre: 'Genre',
  other: 'Tambahan',
};

/** How many genres show before "+N lainnya". */
const COLLAPSED_COUNT = 16;

const EMPTY_FILTERS = Object.fromEntries(
  KOMIKU_FILTER_KEYS.map((key) => [key, null]),
) as Record<KomikuFilterKey, null>;

/** Explore tab for the Komiku source (`/explore?source=komiku`). */
export function KomikuExplore() {
  const [params, setParams] = useQueryStates(komikuExploreParsers);
  const [open, setOpen] = useState(false);
  const [debouncedSearch] = useDebounceValue(params.search.trim(), 500);

  const searching = debouncedSearch.length > 0;
  const activeKeys = KOMIKU_FILTER_KEYS.filter((key) => params[key]);

  const categories = useQuery({
    ...trpc.komiku.categories.queryOptions(),
    enabled: open || activeKeys.length > 0,
    staleTime: Infinity,
  });

  const nameOf = (key: KomikuFilterKey, id: string) =>
    categories.data?.[key].find((item) => item.id === id)?.name ?? id;

  const sortLabel =
    KOMIKU_SORT_OPTIONS.find((option) => option.value === params.orderby)
      ?.label ?? 'Urutkan';

  const filter = Object.fromEntries(
    activeKeys.map((key) => [key, params[key] ?? undefined]),
  );

  const list = useInfiniteQuery({
    ...trpc.komiku.list.infiniteQueryOptions(
      { orderby: params.orderby, ...filter },
      {
        initialCursor: 1,
        getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
        placeholderData: keepPreviousData,
      },
    ),
    enabled: !searching,
  });

  const search = useInfiniteQuery({
    ...trpc.komiku.search.infiniteQueryOptions(
      { q: debouncedSearch },
      {
        initialCursor: 1,
        getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
        placeholderData: keepPreviousData,
      },
    ),
    enabled: searching,
  });

  const query = searching ? search : list;

  const seen = new Set<number>();
  const items =
    query.data?.pages
      .flatMap((page) => page.items)
      .filter((series) => !seen.has(series.id) && seen.add(series.id)) ?? [];

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Cari judul komik</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              className="h-10 w-full rounded-xl border border-border bg-(--field-background) pl-9 pr-9 text-sm outline-none placeholder:text-muted focus:border-accent"
              enterKeyHint="search"
              placeholder="Cari judul di Komiku..."
              type="text"
              value={params.search}
              onChange={(e) =>
                setParams({ search: e.target.value }, { history: 'replace' })
              }
            />
            {params.search && (
              <button
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-foreground"
                type="button"
                onClick={() =>
                  setParams({ search: null }, { history: 'replace' })
                }
              >
                <X className="size-4" />
              </button>
            )}
          </label>

          <button
            aria-controls="komiku-filters"
            aria-expanded={open}
            className={cn(
              'relative flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition-colors disabled:opacity-50',
              open ? 'accent-gradient' : 'bg-amber-soft hover:bg-amber-soft/70',
            )}
            disabled={searching}
            type="button"
            onClick={() => setOpen((value) => !value)}
          >
            <SlidersHorizontal
              className={cn('size-4', !open && 'text-accent')}
            />
            <span className="max-sm:hidden">Filter</span>
            {activeKeys.length > 0 && (
              <span
                aria-label={`${activeKeys.length} filter aktif`}
                className="absolute -right-1 -top-1 size-2.5 rounded-full bg-accent ring-2 ring-background"
              />
            )}
          </button>

          <Dropdown>
            <Dropdown.Trigger
              aria-label={`Urutkan: ${sortLabel}`}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-amber-soft px-3.5 text-sm font-semibold outline-none transition-colors hover:bg-amber-soft/70 focus-visible:ring-2 focus-visible:ring-accent data-[disabled]:opacity-50"
              isDisabled={searching}
            >
              <ArrowUpDown className="size-4 text-accent" />
              <span className="max-sm:hidden">{sortLabel}</span>
            </Dropdown.Trigger>
            <Dropdown.Popover placement="bottom end">
              <Dropdown.Menu
                disallowEmptySelection
                selectedKeys={new Set([params.orderby])}
                selectionMode="single"
                onAction={(key) =>
                  setParams({ orderby: key as typeof params.orderby })
                }
              >
                {KOMIKU_SORT_OPTIONS.map((option) => (
                  <Dropdown.Item
                    key={option.value}
                    id={option.value}
                    textValue={option.label}
                  >
                    <Label>{option.label}</Label>
                    <Dropdown.ItemIndicator />
                  </Dropdown.Item>
                ))}
              </Dropdown.Menu>
            </Dropdown.Popover>
          </Dropdown>
        </div>

        {searching && (
          <p className="text-xs text-muted">
            Filter dan urutan tidak berlaku saat mencari di Komiku.
          </p>
        )}

        {open && !searching && (
          <div
            className="panel animate-fade-in space-y-5 border border-border p-4 md:p-5"
            id="komiku-filters"
          >
            {KOMIKU_FILTER_KEYS.map((key) => (
              <FilterGroup
                key={key}
                collapsible={key === 'genre'}
                items={categories.data?.[key]}
                label={FILTER_LABEL[key]}
                value={params[key]}
                onChange={(value) => setParams({ [key]: value })}
              />
            ))}

            <div className="flex justify-end">
              <button
                className="text-sm font-medium text-accent underline underline-offset-4 hover:text-amber-deep"
                type="button"
                onClick={() => setParams(EMPTY_FILTERS)}
              >
                Hapus semua
              </button>
            </div>
          </div>
        )}

        {!searching && activeKeys.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {activeKeys.map((key) => (
              <button
                key={key}
                aria-label={`Hapus filter ${FILTER_LABEL[key]}`}
                className="flex h-8 items-center gap-1.5 rounded-lg bg-amber-soft px-3 text-sm transition-colors hover:bg-amber-soft/70"
                type="button"
                onClick={() => setParams({ [key]: null })}
              >
                <span className="text-muted">{FILTER_LABEL[key]}:</span>
                {nameOf(key, params[key]!)}
                <X className="size-3.5 text-accent" />
              </button>
            ))}
            <button
              className="px-1 text-sm font-medium text-accent underline underline-offset-4 hover:text-amber-deep"
              type="button"
              onClick={() => setParams(EMPTY_FILTERS)}
            >
              Hapus
            </button>
          </div>
        )}
      </div>

      {!query.isLoading && !query.isError && items.length === 0 && (
        <div className="flex flex-col items-center gap-2 py-20 text-center text-muted">
          <SearchX className="size-10" />
          <p>Komik tidak ditemukan di Komiku.</p>
        </div>
      )}

      {query.isError && items.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-20 text-center">
          <p className="text-muted">Komiku tidak merespons.</p>
          <button
            className="accent-gradient rounded-lg px-4 py-2 text-sm font-medium"
            type="button"
            onClick={() => query.refetch()}
          >
            Coba lagi
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {query.isLoading
          ? Array.from({ length: 10 }, (_, i) => <ListCardSkeleton key={i} />)
          : items.map((series) => (
              <KomikuListCard key={series.id} series={series} />
            ))}
      </div>

      {query.hasNextPage && (
        <LoadMore
          isLoading={query.isFetchingNextPage}
          onPress={() => query.fetchNextPage()}
        />
      )}
    </div>
  );
}

function FilterGroup({
  label,
  items,
  value,
  collapsible,
  onChange,
}: {
  label: string;
  items?: KomikuTermOption[];
  value: string | null;
  collapsible?: boolean;
  onChange: (value: string | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);

  const term = query.trim().toLowerCase();
  const matches = (items ?? []).filter(
    (item) =>
      item.id === value || !term || item.name.toLowerCase().includes(term),
  );
  const visible =
    collapsible && !term && !expanded
      ? matches.slice(0, COLLAPSED_COUNT)
      : matches;
  // Keep the selected one visible even when collapsed.
  const selected = matches.find((item) => item.id === value);

  if (selected && !visible.includes(selected)) visible.unshift(selected);

  const hiddenCount = matches.length - visible.length;

  return (
    <fieldset className="space-y-2">
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <legend className="text-sm text-muted">{label}</legend>
        {collapsible && (
          <label className="relative w-full sm:w-64">
            <span className="sr-only">Cari {label.toLowerCase()}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              className="h-9 w-full rounded-lg border border-border bg-(--field-background) pl-9 pr-3 text-sm outline-none placeholder:text-muted focus:border-accent"
              placeholder={`Cari ${label.toLowerCase()}`}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {!items &&
          Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              className="h-8 w-20 animate-pulse rounded-lg bg-surface-secondary"
            />
          ))}

        {items && (
          <Chip active={value === null} onClick={() => onChange(null)}>
            Semua
          </Chip>
        )}

        {visible.map((item) => (
          <Chip
            key={item.id}
            active={value === item.id}
            onClick={() => onChange(value === item.id ? null : item.id)}
          >
            {item.name}
          </Chip>
        ))}

        {collapsible && !term && (hiddenCount > 0 || expanded) && (
          <button
            className="h-8 px-2 text-sm font-medium text-accent hover:text-amber-deep"
            type="button"
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? 'Lebih sedikit' : `+${hiddenCount} lainnya`}
          </button>
        )}
      </div>
    </fieldset>
  );
}

function Chip({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      aria-pressed={active}
      className={cn(
        'h-8 shrink-0 whitespace-nowrap rounded-lg px-3 text-sm transition-colors',
        active
          ? 'accent-gradient font-semibold'
          : 'bg-amber-soft/70 hover:bg-amber-soft',
      )}
      type="button"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
