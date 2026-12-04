import { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { applyUpdate, useUpdateAvailable } from '../lib/pwa';
import { Button } from './ui/button';

/** Shown when a newer version of the app has been deployed: reload now, or keep working and do it later. */
export default function UpdateBanner() {
    const available = useUpdateAvailable();
    const [dismissed, setDismissed] = useState(false);
    const [busy, setBusy] = useState(false);
    if (!available || dismissed) return null;
    return (<div role="status" aria-live="polite" className="fixed inset-x-4 bottom-4 z-[10300] mx-auto max-w-md sm:inset-x-auto sm:bottom-6 sm:right-6 sm:mx-0">
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-teal-700 dark:text-teal-300"><RefreshCw className={busy ? 'h-5 w-5 animate-spin' : 'h-5 w-5'} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">Update available</p>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">A newer version of CareerFlow is ready. Reload to get the latest changes.</p>
          <div className="mt-3 flex items-center gap-2">
            <Button size="sm" className="h-9" disabled={busy} onClick={() => { setBusy(true); applyUpdate(); }}>{busy ? 'Updating…' : 'Reload now'}</Button>
            <Button size="sm" variant="ghost" className="h-9" onClick={() => setDismissed(true)}>Later</Button>
          </div>
        </div>
        <button type="button" onClick={() => setDismissed(true)} aria-label="Dismiss" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
      </div>
    </div>);
}
