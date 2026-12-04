export const QUERY_CACHE_OPTIONS = {
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: true, // only refetches stale data; restored (persisted) data is always marked stale on startup
    refetchOnReconnect: false,
} as const;
