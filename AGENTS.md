# Repository Guidelines

## Project Overview

Freenigami is a free manga reader and anime player. It aggregates three
upstream sources behind one tRPC API:

- **Shinigami**: manga series and chapters (default source).
- **Komiku**: a second manga source, selected with `?source=komiku`.
- **Mikonime**: anime, served under `/beta/anime`.

There are no user accounts. Bookmarks, reading history and settings live in
`localStorage` through Zustand. The UI copy is Indonesian; keep it that way.
The app is deployed on Vercel (`freenigami.vercel.app`).

## Architecture & Data Flow

```
upstream API → src/services/<source>/* → src/trpc/router/<ns>.ts
  → /api/trpc (Cache-Control per tier) → trpc.<ns>.<proc>.queryOptions()
  → useQuery / useInfiniteQuery in a 'use client' component
```

- **Pages render statically and fetch in the browser.** Each `page.tsx` is an
  async server component that only awaits `params` and renders a client view
  inside `<Suspense fallback={<XFallback />}>`. Dynamic routes export
  `generateStaticParams() { return []; }`. The repo has no RSC prefetch, no
  `HydrationBoundary`, and no `createCaller`. Don't read `searchParams` in a
  server page, because that makes it dynamic.
- **tRPC** (`src/trpc/init.ts`): `router` and `appProcedure` (no context, no
  middleware). Zod errors are formatted as `UNPROCESSABLE_CONTENT` with
  `data.issues`. The root router is `src/trpc/router/index.ts`
  (`anime`, `series`, `chapter`, `komiku`).
- **Caching is centralized in `src/configs/cache.ts`. Read it before you touch
  data fetching.**
  - `CACHE_TIERS` (`feed`, `search`, `detail`, `chapter`, `reference`) set
    `server` (Next fetch `revalidate`), `cdn` (`s-maxage`), `swr`, and `client`
    (React Query `staleTime`).
  - `PROCEDURE_TIERS` maps `'ns.proc'` to a tier. A procedure that is not
    listed is never CDN-cached, travels in the streamed batch link, and gets a
    60s client `staleTime`. `anime.sources` is left out on purpose because
    stream URLs expire.
  - `src/trpc/client.ts` uses a `splitLink`: tiered queries go through
    `httpLink` as one GET each, so the edge can cache them. Everything else
    goes through `httpBatchStreamLink`.
  - `src/app/api/trpc/[trpc]/route.ts` sets `cache-control` through
    `cacheControlFor` and sets `maxDuration = 60` for the anime catalog's cold
    start.
  - Upstream fetches pass `serverCache(tier)` as their fetch init. Don't add
    ad-hoc `revalidate` values.
- **Sources**
  - Shinigami (`services/series/list.ts`, `services/chapter/list.ts`,
    `lib/api.ts` `fetchApi`): calls the primary `api.shinigami.io` and falls
    back to the "legacy" `api.shngm.io` on a network error or 5xx. The legacy
    host is a live fallback, not dead code. The chapter cursor format is
    `"<page>|<freshCursor>"`.
  - Komiku (`services/komiku/client.ts`, shared types in `lib/komiku.ts`): a
    JSON API on `index.komikid.org` and `content.komikid.org`. The `chapter`
    and `image` fields are AES-256-CBC encrypted (`decryptField`).
  - Mikonime (`services/anime/mikonime.ts`, `services/anime/catalog.ts`):
    connects to a hard-coded origin IP with `rejectUnauthorized: false` to get
    past Cloudflare. This is fragile by design. The whole catalog is held in
    module memory (10 min TTL, deduped in-flight), and browse, facets and
    search run in memory. The file header calls it "Playground-only"; that is
    stale, because production routes use it.
- **Images**: Shinigami images go through `/api/proxy/image/[id]`, which tries
  several CDN bases with `Promise.any`. Build those URLs with `proxyImage()`
  from `lib/format.ts`. Komiku thumbnails resize with `?resize=W,H`
  (`komikuImage`). `next.config.ts` sets `images.unoptimized: true`, and
  `remotePatterns` must list any host that `next/image` loads directly.
- **Source switching**: `sourceParser` in `lib/komiku-params.ts` (nuqs) feeds
  `components/source-switch.tsx`, wrapped in a Suspense whose fallback is the
  Shinigami view, so the static HTML always shows Shinigami. Komiku ids are
  numbers and kept separate from Shinigami ids, including separate bookmark
  stores.

## Key Directories

| Path | Purpose |
| --- | --- |
| `src/app/(panel)/` | Main site with header/footer: home, explore, bookmarks, `series/[seriesId]`, `komiku/series/[id]`, `beta/anime/**` |
| `src/app/read/[seriesId]/[chapterId]/`, `src/app/komiku/read/...` | Full-screen readers with no site chrome. The Shinigami reader `layout.tsx` is a client component that owns the bars and sheets |
| `src/app/api/` | `trpc/[trpc]` handler, `proxy/image/[id]` |
| `src/components/` | Folders mirror routes literally (`components/read/[seriesId]/[chapterId]/…`, `components/(panel)/series/[seriesId]/…`). Feature folders: `komiku/`, `anime-beta/`, `anime/` (the hls.js `video-player.tsx` used by anime-beta). Primitives live in `ui/` |
| `src/trpc/` | `init.ts`, `client.ts` (the `trpc` options proxy and `queryClient`), `router/*` |
| `src/services/` | Upstream fetch and normalize code, one folder per source |
| `src/lib/` | Shared types, parsers, helpers (`utils.ts` `cn`, `format.ts`, `query.ts`, `*-params.ts` nuqs parsers) |
| `src/schema/` | Zod schemas (`PaginationSchema`, series, chapter, taxonomy) |
| `src/stores/` | Zustand stores |
| `src/configs/` | `cache.ts` (tiers), `site.ts` (metadata) |

## Development Commands

```bash
pnpm install
pnpm dev                    # next dev --turbopack
pnpm lint                   # eslint . (warnings don't fail it)
pnpm exec eslint src/path   # fast lint scoped to the files you changed
pnpm exec tsc --noEmit      # typecheck (there is no script for it)
pnpm exec prettier --check .
pnpm build                  # next build --turbopack; slow, for a final check
```

## Code Conventions & Common Patterns

- **Formatting** (`.prettierrc`): single quotes, semicolons, trailing commas,
  print width 80, 2 spaces.
- **ESLint rules that shape code** (`eslint.config.mjs`):
  - `import/order`: type imports first, then builtin, external, then `~/…`
    (treated as external, placed after it), then relative imports. Put a
    blank line between groups.
  - `padding-line-between-statements`: a blank line before every `return` and
    after each block of `const`/`let` declarations.
  - `react/jsx-sort-props`: reserved props first, then shorthand props,
    alphabetical order, callbacks last.
  - `@tanstack/query/exhaustive-deps` is an **error**. Unused variables are
    errors unless prefixed with `_`. `no-console` warns.
  - Keep the existing `eslint-disable @next/next/no-img-element` comments on
    `<img>` tags.
- **Imports**: use the `~/` alias for `src/*`. `verbatimModuleSyntax` is on,
  so type-only imports need `import type`.
- **Files and names**: kebab-case files, one main export per file. Put the
  skeleton `XFallback` next to `X`, and name whole-page compositions `XView`.
  Hooks are `use-*.ts`.
- **Client components**: almost every component file starts with
  `'use client'`. Keep client-only nuqs parsers out of files the server
  imports; this is why `lib/komiku-params.ts` is separate from `lib/komiku.ts`.
- **Data fetching**:
  `useQuery(trpc.ns.proc.queryOptions(input, { …overrides }))`, plus
  `infiniteQueryOptions` with `getNextPageParam` and
  `placeholderData: keepPreviousData` for lists. Prefetch on intent: call
  `queryClient.prefetchQuery` in `onPointerEnter`, and prefetch the next and
  previous chapter in the reader. Debounce search inputs with `usehooks-ts`
  `useDebounceValue` (400 ms).
- **Errors (server)**: throw `TRPCError`. Upstream failures become
  `BAD_GATEWAY` with an Indonesian message: `.catch(badGateway)` in
  `router/komiku.ts`, `upstream()` in `router/anime.ts` (it hides the source
  name). Missing ids or slugs become `NOT_FOUND`. On the client, skip retries
  for not-found errors (`retry: (n, err) => !isNotFound(err) && n < 2`).
- **Inputs**: zod. Paginated inputs extend `PaginationSchema` (`page_size` is
  at most 100). The cursor is `next_offset` for Shinigami, `nextCursor` for
  Komiku, and `"<page>|cursor"` for chapters.
- **State**:
  - Zustand `create<T>()(persist(…, { name: 'freenigami-<thing>', version: 1,
    partialize }))`. Bump `version` and add `migrate` when the persisted shape
    changes. Some stores have no `version` yet (`reader-settings`, anime
    history, search history).
  - Read localStorage-backed UI through the `use*Hydrated()` helpers
    (`useSyncExternalStore`, which is `false` on the server) to avoid
    hydration mismatches.
  - Update state immutably, and return the unchanged `state` for no-ops.
  - Use `useReaderSettings.getState()` in event handlers that should not
    subscribe.
  - `useReaderSession.autoScrolling` is intentionally not persisted and lives
    in the store so it survives chapter navigation.
- **URL state**: nuqs parsers with `withDefault` (`lib/parser.ts`,
  `lib/komiku-params.ts`), used through `useQueryStates` in client components.
- **Styling**: Tailwind 4 with the dark theme only. Use the token classes
  `bg-background`, `bg-surface*`, `text-muted`, `border-border` and the
  `--accent` amber (`#ffc81f`). Helper classes `.panel`, `.accent-gradient`
  and `.no-scrollbar` live in `src/styles/globals.css`, and new tokens go in
  its `.dark` block. Combine classes with `cn()` (`lib/utils.ts`). Components
  come from `@heroui/react` v3; overlays use `react-aria-components`
  (`ui/bottom-sheet.tsx`). Icons are `lucide-react`, and icon-only buttons
  need an Indonesian `aria-label`.
- **Layout stability and iOS**: fallbacks must match the loaded height
  (watch CLS). Use `min-h-svh`. The reader bar uses `--bottom-bar-shadow`, which
  spreads upward for iOS 26 Safari's glass toolbar. The video player uses
  `webkitEnterFullscreen` on iPhone and native HLS on Safari, and loads hls.js
  with a dynamic import elsewhere.

## Important Files

- `src/configs/cache.ts`: cache tiers and the procedure→tier map. Update it
  for every new cacheable query.
- `src/trpc/client.ts`, `src/lib/query.ts`, `src/components/providers.tsx`:
  client data plumbing (QueryClient singleton, NuqsAdapter, devtools).
- `src/app/api/trpc/[trpc]/route.ts`, `src/app/api/proxy/image/[id]/route.ts`
- `src/app/layout.tsx`: root layout (`<html className="dark">`, Providers,
  SearchDialog, Vercel Analytics and SpeedInsights). `src/configs/site.ts`
  holds the metadata.
- Reader: `src/app/read/[seriesId]/[chapterId]/layout.tsx`, plus these files
  under `src/components/read/[seriesId]/[chapterId]/`:
  `focus-mode.tsx` (tap zones), `use-reader-automation.ts` (autoscroll and
  infinite chapter), and `use-page-reveal.ts` (ordered image reveal with
  `data-pages-pending`).
- `next.config.ts`: image hosts only.

## Runtime/Tooling Preferences

- Use Node `22.17.0` (`.nvmrc`) and pnpm `10.17.1` (`packageManager`). Don't
  use npm or yarn. `.npmrc` hoists eslint packages.
- Next.js `16.0.10` and React `19.2.3` are pinned exactly, and
  `eslint-config-next` must match Next. Turbopack is turned on by script
  flags only.
- The only env var the code reads is `NEXT_PUBLIC_SITE_URL` (optional, with a
  fallback). The keys in `.env` (auth, DB, OAuth) are unused leftovers. Never
  copy their values.
- `tsx` is installed but unused. `services/sync/series.ts` is an empty stub.
  `CACHE_TAGS.SERIES_LIST` is set as a tag but nothing calls `revalidateTag`.
- `.vscode/mcp.json` provides the HeroUI MCP server (`@heroui/react-mcp`); use
  it for HeroUI v3 APIs.
- The repo has no README or docs. `services/komiku/client.ts` refers to
  `komiku-content-api-brief.md`, which was removed, so the endpoint shapes
  exist only in code.
- Commits use conventional, lowercase, user-facing subjects, for example
  `feat: add Focus Mode to the reader with selectable tap zones` and
  `perf: cache tRPC queries per data tier on the server, edge and browser`.

## Testing & QA

- The repo has no test framework, test files or CI. Verify a change with:
  1. `pnpm exec eslint <changed paths>` (or `pnpm lint`)
  2. `pnpm exec tsc --noEmit`
  3. `pnpm exec prettier --check <changed paths>`
  4. Manual checks in `pnpm dev`. For UI changes, check mobile widths and the
     reader on iOS Safari when the bars, scrolling or video are involved.
- Run `pnpm build` before you ship caching or routing changes, to confirm
  pages are still static (look for `○`/`●` in the route table).
- There is no coverage expectation. If you add tests, discuss the framework
  first.
