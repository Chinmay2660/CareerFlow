import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

/** Small separate popup (own backdrop) asking whether to throw away unsaved edits. */
export default function DiscardConfirm({ open, onKeep, onDiscard }: { open: boolean; onKeep: () => void; onDiscard: () => void }) {
    const id = useId();
    const keepRef = useRef<HTMLButtonElement>(null);
    useEffect(() => { if (open) keepRef.current?.focus(); }, [open]);
    if (!open || typeof document === 'undefined') return null;
    return createPortal(<div className="fixed inset-0 z-[10100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onKeep} aria-hidden="true"/>
      <div role="alertdialog" aria-modal="true" aria-labelledby={`${id}-t`} className="relative w-full max-w-sm rounded-xl border border-slate-200 bg-background p-5 text-center shadow-2xl dark:border-slate-700">
        <h3 id={`${id}-t`} className="text-base font-semibold">Discard your changes?</h3>
        <p className="mt-1 text-sm text-muted-foreground">You have unsaved edits that will be lost.</p>
        <div className="mt-4 flex justify-center gap-2">
          <button ref={keepRef} type="button" onClick={onKeep} className="min-h-[40px] rounded-lg border border-slate-300 px-4 text-sm font-medium hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-700 dark:hover:bg-slate-800">Keep editing</button>
          <button type="button" onClick={onDiscard} className="min-h-[40px] rounded-lg bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-700 focus-visible:ring-2 focus-visible:ring-red-400">Discard</button>
        </div>
      </div>
    </div>, document.body);
}
