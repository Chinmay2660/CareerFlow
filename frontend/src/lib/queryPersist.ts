import { del, get, set } from 'idb-keyval';
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';
import type { Query, QueryClient } from '@tanstack/react-query';

/**
 * Persists the main data queries to IndexedDB so the app paints with the last known data immediately
 * and refreshes in the background. The cache is per device, expires after 12 hours, and is wiped on
 * sign-out, on a 401, and whenever a different user signs in.
 */
const CACHE_KEY = 'careerflow-query-cache';
const USER_KEY = 'careerflow-query-cache-user';
export const PERSIST_MAX_AGE_MS = 12 * 60 * 60 * 1000;
const PERSISTED_ROOTS = new Set(['jobs', 'columns', 'resumes', 'interviews', 'hr-contacts']);

export const queryPersister: Persister = {
    persistClient: async (client: PersistedClient) => { await set(CACHE_KEY, client); },
    restoreClient: async () => (await get<PersistedClient>(CACHE_KEY)) ?? undefined,
    removeClient: async () => { await del(CACHE_KEY); },
};

export const shouldPersistQuery = (query: Query) =>
    query.state.status === 'success' && PERSISTED_ROOTS.has(String(query.queryKey[0]));

/** Wipes the persisted cache (and the in-memory one when a client is given). */
export async function clearQueryCache(queryClient?: QueryClient): Promise<void> {
    queryClient?.clear();
    try {
        await Promise.all([del(CACHE_KEY), del(USER_KEY)]);
    }
    catch {
        /* private mode / blocked storage: nothing to clear */
    }
}

/** Drops the cache when it belongs to a different user than the one now signed in. */
export async function bindCacheToUser(queryClient: QueryClient, userId: string): Promise<void> {
    try {
        const owner = await get<string>(USER_KEY);
        if (owner && owner !== userId) await clearQueryCache(queryClient);
        await set(USER_KEY, userId);
    }
    catch {
        /* ignore */
    }
}
