import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";
import DiscardConfirm from "../DiscardConfirm";

interface DialogCtx {
    requestClose: () => void;
    setDirty: (dirty: boolean) => void;
    titleId: string;
    side: 'center' | 'right';
}
const DialogContext = React.createContext<DialogCtx | null>(null);

/** Forms call this so closing the dialog (Escape, backdrop, X) asks before discarding edits. */
export function useDialogDirty(dirty: boolean) {
    const ctx = React.useContext(DialogContext);
    const setDirty = ctx?.setDirty;
    React.useEffect(() => {
        setDirty?.(dirty);
        return () => setDirty?.(false);
    }, [dirty, setDirty]);
}

// Only the top-most dialog reacts to Escape / traps focus.
const dialogStack: string[] = [];
const FOCUSABLE = 'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]):not([type="hidden"]):not([aria-hidden="true"]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

interface DialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: React.ReactNode;
    containerClassName?: string;
    /** 'right' = full-height drawer sliding in from the right (full screen on phones) */
    side?: 'center' | 'right';
}

const Dialog = ({ open, onOpenChange, children, containerClassName, side = 'center' }: DialogProps) => {
    const mounted = typeof document !== 'undefined';
    const id = React.useId();
    const titleId = `${id}-title`;
    const rootRef = React.useRef<HTMLDivElement>(null);
    const dirtyRef = React.useRef(false);
    const [confirming, setConfirming] = React.useState(false);
    const onOpenChangeRef = React.useRef(onOpenChange);
    React.useEffect(() => { onOpenChangeRef.current = onOpenChange; });

    const requestClose = React.useCallback(() => {
        if (dirtyRef.current) setConfirming(true);
        else onOpenChangeRef.current(false);
    }, []);
    const setDirty = React.useCallback((d: boolean) => { dirtyRef.current = d; }, []);
    const ctx = React.useMemo<DialogCtx>(() => ({ requestClose, setDirty, titleId, side }), [requestClose, setDirty, titleId, side]);

    // Scroll lock (overflow only, so the page never jumps) + focus management + Escape + Tab trap
    React.useEffect(() => {
        if (!open) return;
        const previouslyFocused = document.activeElement as HTMLElement | null;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        dialogStack.push(id);
        const root = rootRef.current;
        const content = root?.querySelector<HTMLElement>('[data-dialog-content]');
        // Keep focus if a field already grabbed it (autoFocus); otherwise move it into the dialog.
        if (content && !content.contains(document.activeElement)) {
            (content.querySelector<HTMLElement>('[data-autofocus]') ?? content).focus({ preventScroll: true });
        }

        const onKey = (e: KeyboardEvent) => {
            if (dialogStack[dialogStack.length - 1] !== id) return;
            if (e.key === 'Escape') {
                e.stopPropagation();
                setConfirming((c) => {
                    if (c) return false;
                    if (dirtyRef.current) return true;
                    onOpenChangeRef.current(false);
                    return false;
                });
                return;
            }
            if (e.key !== 'Tab' || !content) return;
            const active = document.activeElement as HTMLElement | null;
            // Focus inside a floating panel (select / date picker) lives outside this tree: leave it alone.
            if (active && !root?.contains(active)) return;
            const items = Array.from(content.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
            if (items.length === 0) { e.preventDefault(); content.focus(); return; }
            const first = items[0];
            const last = items[items.length - 1];
            if (e.shiftKey && (active === first || active === content)) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            const i = dialogStack.lastIndexOf(id);
            if (i >= 0) dialogStack.splice(i, 1);
            document.body.style.overflow = prevOverflow;
            if (previouslyFocused && document.contains(previouslyFocused)) previouslyFocused.focus({ preventScroll: true });
        };
    }, [open, id]);

    if (!open || !mounted)
        return null;
    return createPortal(<DialogContext.Provider value={ctx}>
      <DiscardConfirm open={confirming} onKeep={() => setConfirming(false)} onDiscard={() => { setConfirming(false); dirtyRef.current = false; onOpenChangeRef.current(false); }} />
      <div ref={rootRef} className="fixed inset-0 z-[9999]">
        <div className="absolute inset-0 bg-black/50" onClick={requestClose} aria-hidden="true"/>
        <div className={cn('pointer-events-none relative flex h-full', side === 'right' ? 'items-stretch justify-end' : 'items-end justify-center sm:items-center sm:p-4')}>
          <div role="dialog" aria-modal="true" aria-labelledby={titleId} className={cn('pointer-events-auto relative z-[10000] w-full', side === 'right' ? 'h-full sm:max-w-xl animate-in slide-in-from-right duration-200' : cn('mx-auto', containerClassName ?? 'max-w-lg'))}>
            {children}
          </div>
        </div>
      </div>
    </DialogContext.Provider>, document.body);
};

const DialogContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & {
    onClose?: () => void;
}>(({ className, children, onClose, ...props }, ref) => {
    const ctx = React.useContext(DialogContext);
    return (<div ref={ref} data-dialog-content tabIndex={-1} className={cn("relative bg-background rounded-t-2xl sm:rounded-xl shadow-2xl w-full max-h-[92dvh] sm:max-h-[85vh] overflow-y-auto overscroll-contain p-5 sm:p-6 border border-slate-200 dark:border-slate-700 focus:outline-none", className, ctx?.side === 'right' && "flex flex-col h-full max-h-none sm:max-h-none max-w-none rounded-none sm:rounded-none sm:rounded-l-2xl border-y-0 border-r-0")} onClick={(e) => e.stopPropagation()} {...props}>
    {(onClose || ctx) && (<button type="button" onClick={ctx ? ctx.requestClose : onClose} className="absolute right-3 top-3 sm:right-4 sm:top-4 flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-teal-500 z-10 cursor-pointer touch-manipulation transition-colors" aria-label="Close dialog">
        <X className="h-5 w-5"/>
      </button>)}
    {children}
  </div>);
});
DialogContent.displayName = "DialogContent";
const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (<div className={cn("flex flex-col space-y-1.5 text-left mb-5 pr-12", className)} {...props}/>);
DialogHeader.displayName = "DialogHeader";
const DialogTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(({ className, ...props }, ref) => {
    const ctx = React.useContext(DialogContext);
    return (<h2 ref={ref} id={ctx?.titleId} className={cn("text-xl font-semibold leading-tight tracking-tight", className)} {...props}/>);
});
DialogTitle.displayName = "DialogTitle";
const DialogDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(({ className, ...props }, ref) => (<p ref={ref} className={cn("text-sm text-muted-foreground", className)} {...props}/>));
DialogDescription.displayName = "DialogDescription";
/** Sticky action bar so the primary button stays visible when a long form scrolls (important on phones). */
const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (<div className={cn("sticky -bottom-5 sm:-bottom-6 -mx-5 -mb-5 sm:-mx-6 sm:-mb-6 mt-6 border-t bg-background/95 px-5 py-3 backdrop-blur sm:px-6", className)} {...props}/>);
DialogFooter.displayName = "DialogFooter";
export { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter };
