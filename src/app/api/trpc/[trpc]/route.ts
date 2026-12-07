import { fetchRequestHandler } from '@trpc/server/adapters/fetch';

import { cacheControlFor } from '~/configs/cache';
import { appRouter } from '~/trpc/router';

function handler(req: Request) {
  return fetchRequestHandler({
    endpoint: '/api/trpc',
    req,
    router: appRouter,
    createContext: () => ({}),
    /**
     * Let Vercel's edge keep public query responses (see `CACHE_TIERS`).
     * Streamed batches send headers before any result is known
     * (`eagerGeneration`), so they and errors are never cached; the client
     * sends cacheable queries unbatched over GET for this reason.
     */
    responseMeta({ info, errors, type, eagerGeneration }) {
      if (type !== 'query' || eagerGeneration || errors.length > 0) return {};

      const cacheControl = cacheControlFor(
        info?.calls.map((call) => call.path) ?? [],
      );

      return cacheControl
        ? { headers: new Headers([['cache-control', cacheControl]]) }
        : {};
    },
  });
}
export { handler as GET, handler as POST };

// The anime catalog is fetched in full on a cold start (~2-3s gzipped,
// longer when the source is slow); don't let the default 10s cut it off.
export const maxDuration = 60;
