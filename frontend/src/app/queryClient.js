import { QueryClient } from '@tanstack/react-query';

/**
 * Creates a TanStack Query client with production-safe retry and caching defaults.
 */
export function createAppQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        gcTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false,
        retry(failureCount, error) {
          const status = error?.response?.status;
          if (status && [400, 401, 403, 404, 409, 422, 429].includes(status)) {
            return false;
          }
          return failureCount < 1;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export const queryClient = createAppQueryClient();
