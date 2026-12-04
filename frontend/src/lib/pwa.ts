// PWA helpers: service worker registration (production only) and the install prompt.
import { useEffect, useState, useSyncExternalStore } from 'react';

// A waiting service worker means a newer deploy is ready; UpdateBanner shows it.
let waitingWorker: ServiceWorker | null = null;
let updateRequested = false;
const listeners = new Set<() => void>();
const setWaiting = (w: ServiceWorker | null) => { waitingWorker = w; listeners.forEach((l) => l()); };
export function useUpdateAvailable(): boolean {
    return useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; }, () => waitingWorker !== null, () => false);
}
/** Activates the waiting worker; the page reloads itself once it takes over. */
export function applyUpdate(): void {
    updateRequested = true;
    waitingWorker?.postMessage({ type: 'SKIP_WAITING' });
}

export const pwaSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator;

export function registerServiceWorker(): void {
    if (!pwaSupported()) return;
    if (!import.meta.env.PROD) {
        // The dev server serves constantly changing modules; remove any worker left from a production visit.
        navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
        if (typeof caches !== 'undefined') caches.keys().then((ks) => ks.filter((k) => k.startsWith('careerflow-')).forEach((k) => caches.delete(k))).catch(() => {});
        return;
    }
    // Reload once when a new worker takes over (only after the user accepted the update)
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloading || !updateRequested) return;
        reloading = true;
        window.location.reload();
    });
    const offerUpdate = (worker: ServiceWorker) => setWaiting(worker);
    const register = () => {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).then((reg) => {
            // already waiting from an earlier visit
            if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
            reg.addEventListener('updatefound', () => {
                const worker = reg.installing;
                worker?.addEventListener('statechange', () => {
                    if (worker.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(worker);
                });
            });
            // long-lived tabs: look for a new deploy hourly and whenever the tab becomes visible again
            const check = () => { reg.update().catch(() => {}); };
            setInterval(check, 60 * 60 * 1000);
            document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
        }).catch(() => {});
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
}

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Exposes a way to show the browser's install prompt, once it is available and the app isn't installed yet. */
export function useInstallPrompt() {
    const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
    useEffect(() => {
        const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as InstallPromptEvent); };
        const onInstalled = () => setDeferred(null);
        window.addEventListener('beforeinstallprompt', onPrompt);
        window.addEventListener('appinstalled', onInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', onPrompt);
            window.removeEventListener('appinstalled', onInstalled);
        };
    }, []);
    return {
        canInstall: deferred !== null,
        install: async () => {
            if (!deferred) return;
            await deferred.prompt();
            await deferred.userChoice.catch(() => {});
            setDeferred(null);
        },
    };
}

let warmed = false;

/**
 * After sign-in, fetch every page chunk while the browser is idle. The service worker caches them
 * (cache-first for /assets), so route changes are instant and the installed app opens offline.
 */
export function warmAppRoutes(): void {
    if (warmed || typeof window === 'undefined') return;
    warmed = true;
    const run = () => {
        const loaders = [
            // the dashboard's charts are the heaviest chunk and the first thing after sign-in: fetch them first
            () => import('../components/JobStageCharts'),
            () => import('../pages/TodayPage'),
            () => import('../pages/DashboardPage'),
            () => import('../pages/InterviewsPage'),
            () => import('../pages/CalendarPage'),
            () => import('../pages/HrContactsPage'),
            () => import('../pages/ResumeManagerPage'),
            () => import('../pages/JobEditorPage'),
            () => import('../components/JobForm'),
        ];
        // one at a time so warming never competes with what the user is doing
        loaders.reduce((chain, load) => chain.then(() => load().then(() => undefined, () => undefined)), Promise.resolve());
    };
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (idle) idle(run, { timeout: 5000 });
    else setTimeout(run, 2500);
}
