import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { PERSIST_MAX_AGE_MS, queryPersister, shouldPersistQuery } from './lib/queryPersist';
import { ThemeProvider } from './contexts/ThemeContext';
import { Toaster } from './components/ui/toaster';
import { registerServiceWorker } from './lib/pwa';

registerServiceWorker();

function shouldRetryQuery(failureCount: number, error: unknown): boolean {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status !== undefined && status >= 400 && status < 500) {
        return false;
    }
    return failureCount < 1;
}

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            retry: shouldRetryQuery,
            staleTime: 5 * 60 * 1000,
            gcTime: PERSIST_MAX_AGE_MS,
        },
    },
});
const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<React.StrictMode>
    <ThemeProvider>
      <PersistQueryClientProvider client={queryClient} persistOptions={{
          persister: queryPersister,
          maxAge: PERSIST_MAX_AGE_MS,
          buster: 'v1',
          dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
        }} onSuccess={() => { void queryClient.invalidateQueries({ refetchType: 'active' }); }}>
        <App />
        <Toaster />
      </PersistQueryClientProvider>
    </ThemeProvider>
  </React.StrictMode>);
