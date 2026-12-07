import {
  createTRPCClient,
  httpBatchStreamLink,
  httpLink,
  splitLink,
} from '@trpc/client';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';

import { procedureTier } from '~/configs/cache';
import { getQueryClient } from '~/lib/query';
import type { AppRouter } from '~/trpc/router';

export const queryClient = getQueryClient();

const url = '/api/trpc';

const trpcClient = createTRPCClient<AppRouter>({
  links: [
    splitLink({
      // Cacheable queries go one per GET request: a stable URL per query is
      // what lets Vercel's edge reuse the response (a batch's URL mixes
      // whatever happened to be requested together, and a streamed batch
      // can't carry cache headers at all).
      condition: (op) => op.type === 'query' && !!procedureTier(op.path),
      true: httpLink({ url }),
      // Everything else stays in streamed batches: each query in a batch
      // resolves as soon as it is ready.
      false: httpBatchStreamLink({ url }),
    }),
  ],
});

export const trpc = createTRPCOptionsProxy<AppRouter>({
  client: trpcClient,
  queryClient,
});
