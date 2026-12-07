import { isServer, QueryClient } from '@tanstack/react-query';

import { clientStaleTime } from '~/configs/cache';

let queryClient: null | QueryClient = null;

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // tRPC query keys start with the procedure path, e.g.
        // [['komiku', 'series'], { input }]; see `CACHE_TIERS`.
        staleTime: ({ queryKey: [path] }) =>
          clientStaleTime(Array.isArray(path) ? path.join('.') : ''),
      },
    },
  });
}

export function getQueryClient() {
  if (isServer) {
    return makeQueryClient();
  }

  return (queryClient ??= makeQueryClient());
}
