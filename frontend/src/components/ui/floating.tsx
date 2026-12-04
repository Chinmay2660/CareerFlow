import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

/** Native-value helpers so custom controls can drive hidden native inputs (react-hook-form + controlled usage keep working). */
export function setNativeValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
    const proto = Object.getPrototypeOf(el);
    Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
}

const watched = new WeakMap<HTMLElement, { current: (v: string) => void }>();

/** Notify `onSet` when code assigns `el.value = x` (react-hook-form reset/setValue). */
export function watchValueAssignments(el: HTMLInputElement | HTMLSelectElement, onSet: (v: string) => void) {
    const existing = watched.get(el);
    if (existing) {
        existing.current = onSet;
        return;
    }
    watched.set(el, { current: onSet });
    const base = Object.getOwnPropertyDescriptor(el, "value")
        ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value");
    if (!base?.get || !base?.set) return;
    Object.defineProperty(el, "value", {
        configurable: true,
        get() { return base.get!.call(el); },
        set(v: string) {
            base.set!.call(el, v);
            watched.get(el)?.current(String(v ?? ""));
        },
    });
}

export function mergeRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
    return (node: T | null) => {
        refs.forEach((ref) => {
            if (typeof ref === "function") ref(node);
            else if (ref) (ref as React.MutableRefObject<T | null>).current = node;
        });
    };
}

type Position = { top?: number; bottom?: number; left: number; width: number; maxHeight: number };

export function useFloatingPosition(open: boolean, triggerRef: React.RefObject<HTMLElement | null>, desiredHeight: number, minWidth = 0) {
    const [pos, setPos] = React.useState<Position | null>(null);
    React.useLayoutEffect(() => {
        if (!open) return;
        const update = () => {
            const el = triggerRef.current;
            if (!el) return;
            const r = el.getBoundingClientRect();
            const margin = 8;
            const below = window.innerHeight - r.bottom - margin;
            const above = r.top - margin;
            const flip = below < desiredHeight && above > below;
            const width = Math.max(r.width, minWidth);
            const left = Math.min(Math.max(margin, r.left), Math.max(margin, window.innerWidth - width - margin));
            setPos(flip
                ? { bottom: window.innerHeight - r.top + 4, left, width, maxHeight: Math.min(desiredHeight, above) }
                : { top: r.bottom + 4, left, width, maxHeight: Math.min(desiredHeight, below) });
        };
        update();
        window.addEventListener("resize", update);
        window.addEventListener("scroll", update, true);
        return () => {
            window.removeEventListener("resize", update);
            window.removeEventListener("scroll", update, true);
        };
    }, [open, triggerRef, desiredHeight, minWidth]);
    return open ? pos : null;
}

interface FloatingPanelProps {
    open: boolean;
    onClose: () => void;
    triggerRef: React.RefObject<HTMLElement | null>;
    desiredHeight: number;
    minWidth?: number;
    className?: string;
    children: React.ReactNode;
    onKeyDown?: (e: React.KeyboardEvent) => void;
    role?: string;
    panelRef?: React.RefObject<HTMLDivElement | null>;
}

export function FloatingPanel({ open, onClose, triggerRef, desiredHeight, minWidth, className, children, onKeyDown, role, panelRef }: FloatingPanelProps) {
    const localRef = React.useRef<HTMLDivElement>(null);
    const ref = panelRef ?? localRef;
    const pos = useFloatingPosition(open, triggerRef, desiredHeight, minWidth);
    React.useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            const t = e.target as Node;
            if (ref.current?.contains(t) || triggerRef.current?.contains(t)) return;
            onClose();
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.stopPropagation();
                onClose();
                triggerRef.current?.focus();
            }
        };
        document.addEventListener("pointerdown", onDown, true);
        document.addEventListener("keydown", onKey, true);
        return () => {
            document.removeEventListener("pointerdown", onDown, true);
            document.removeEventListener("keydown", onKey, true);
        };
    }, [open, onClose, ref, triggerRef]);
    if (!open || !pos) return null;
    return createPortal(<div ref={ref} role={role} onKeyDown={onKeyDown} style={{ position: "fixed", top: pos.top, bottom: pos.bottom, left: pos.left, width: pos.width, maxHeight: pos.maxHeight, zIndex: 10050 }} className={cn("overflow-auto rounded-lg border border-slate-200 bg-white text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100", className)}>
      {children}
    </div>, document.body);
}

export const triggerClass = cn(
    "flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 dark:border-slate-700",
    "bg-white dark:bg-slate-900 min-h-[44px] px-3 py-2 text-left",
    "text-base text-slate-900 dark:text-slate-100 md:text-sm touch-manipulation",
    "focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500",
    "disabled:cursor-not-allowed disabled:opacity-50 transition-colors",
);

const LAYOUT_CLASS = /^(flex-|flex$|grow|shrink|self-|col-span|(sm:|md:|lg:)?(w|min-w|max-w)-|(sm:|md:|lg:)col-span)/;
export function splitLayoutClasses(className?: string) {
    const all = (className ?? "").split(/\s+/).filter(Boolean);
    const layout = all.filter((c) => LAYOUT_CLASS.test(c));
    const hasWidth = layout.some((c) => /^w-/.test(c));
    return { layout: cn(layout.join(" "), !hasWidth && "w-full"), all: all.join(" ") };
}
