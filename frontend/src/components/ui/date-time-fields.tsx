import * as React from "react";
import { addDays, addMonths, endOfMonth, format, isSameDay, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { FloatingPanel, mergeRefs, setNativeValue, splitLayoutClasses, triggerClass, watchValueAssignments } from "./floating";

type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">;

function parseDateValue(v?: string): Date | null {
    if (!v) return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return isNaN(d.getTime()) ? null : d;
}

/** Shared plumbing: hidden native text input keeps value/events for react-hook-form and controlled usage. */
function useHiddenInput(forwardedRef: React.ForwardedRef<HTMLInputElement>, value: unknown, defaultValue: unknown) {
    const nativeRef = React.useRef<HTMLInputElement | null>(null);
    const controlled = value !== undefined;
    const [inner, setInner] = React.useState(defaultValue !== undefined ? String(defaultValue) : "");
    const attach = React.useCallback((el: HTMLInputElement | null) => {
        nativeRef.current = el;
        if (!el) return;
        watchValueAssignments(el, (v) => setInner(v));
        setInner((prev) => (el.value !== prev ? el.value : prev));
    }, []);
    const ref = React.useCallback((node: HTMLInputElement | null) => mergeRefs<HTMLInputElement>(attach, forwardedRef)(node), [attach, forwardedRef]);
    React.useLayoutEffect(() => {
        const el = nativeRef.current;
        if (el && !controlled && el.value !== inner) setInner(el.value);
    });
    const emit = (next: string) => {
        const el = nativeRef.current;
        if (el) {
            setNativeValue(el, next);
            el.dispatchEvent(new Event("input", { bubbles: true }));
        }
        if (!controlled) setInner(next);
    };
    return { ref, current: controlled ? String(value ?? "") : inner, emit };
}

const DateField = React.forwardRef<HTMLInputElement, FieldProps>(({ className, id, value, defaultValue, disabled, placeholder, min, max, ...rest }, forwardedRef) => {
    const { ref, current, emit } = useHiddenInput(forwardedRef, value, defaultValue);
    const triggerRef = React.useRef<HTMLButtonElement>(null);
    const [open, setOpen] = React.useState(false);
    const selected = parseDateValue(current);
    const [month, setMonth] = React.useState(() => startOfMonth(selected ?? new Date()));
    const [activeDay, setActiveDay] = React.useState<Date>(() => selected ?? new Date());
    const focusPending = React.useRef(false);
    const close = React.useCallback(() => setOpen(false), []);
    const gridStart = startOfWeek(startOfMonth(month));
    const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
    const minD = parseDateValue(typeof min === "string" ? min : undefined);
    const maxD = parseDateValue(typeof max === "string" ? max : undefined);
    // Move focus to the active day after the grid re-renders (retry a few frames while the panel mounts)
    React.useEffect(() => {
        if (!focusPending.current) return;
        let tries = 0;
        let frame = 0;
        const attempt = () => {
            const el = document.querySelector<HTMLElement>(`[data-day="${format(activeDay, 'yyyy-MM-dd')}"]`);
            if (el) { el.focus(); focusPending.current = false; }
            else if (tries++ < 8) frame = requestAnimationFrame(attempt);
        };
        attempt();
        return () => cancelAnimationFrame(frame);
    }, [activeDay, month, open]);
    const moveDay = (e: React.KeyboardEvent) => {
        const delta: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
        let next: Date | null = null;
        if (e.key in delta) next = addDays(activeDay, delta[e.key]);
        else if (e.key === 'PageDown') next = addMonths(activeDay, 1);
        else if (e.key === 'PageUp') next = addMonths(activeDay, -1);
        else if (e.key === 'Home') next = startOfWeek(activeDay);
        else if (e.key === 'End') next = addDays(startOfWeek(activeDay), 6);
        if (!next) return;
        e.preventDefault();
        setActiveDay(next);
        if (!isSameMonth(next, month)) setMonth(startOfMonth(next));
        focusPending.current = true;
    };
    const [typed, setTyped] = React.useState('');
    const typedDate = parseTyped(typed);
    const typedInvalid = typed.trim() !== '' && !typedDate;
    const onTyped = (text: string) => {
        setTyped(text);
        const d = parseTyped(text);
        if (d) { setActiveDay(d); setMonth(startOfMonth(d)); }
    };
    const pick = (d: Date) => { emit(format(d, "yyyy-MM-dd")); setOpen(false); triggerRef.current?.focus(); };
    const { layout, all } = splitLayoutClasses(className);
    const today = new Date();
    return (<div className={cn("relative", layout)}>
      <input ref={ref} type="text" value={value as string | undefined} defaultValue={defaultValue} tabIndex={-1} aria-hidden="true" className="pointer-events-none absolute h-0 w-0 opacity-0" {...rest} />
      <button ref={triggerRef} id={id} type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} onClick={() => { if (!open) { const start = selected ?? new Date(); setMonth(startOfMonth(start)); setActiveDay(start); setTyped(''); focusPending.current = true; } setOpen((o) => !o); }} className={cn(triggerClass, all)}>
        <span className={cn("truncate", !selected && "text-slate-400 dark:text-slate-500")}>{selected ? format(selected, "MMM d, yyyy") : (placeholder || "Select date")}</span>
        <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" />
      </button>
      <FloatingPanel open={open} onClose={close} triggerRef={triggerRef} desiredHeight={480} minWidth={288} role="dialog" className="p-3">
        <input value={typed} onChange={(e) => onTyped(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (typedDate) pick(typedDate); } }} placeholder="Type a date: 31/12/2026" aria-label="Type a date" aria-invalid={typedInvalid} inputMode="numeric" className={cn("mb-2 h-9 w-full rounded-md border bg-transparent px-2 text-sm outline-none focus:border-teal-500", typedInvalid ? "border-red-500" : "border-slate-300 dark:border-slate-700")} />
        <div className="mb-2 flex items-center justify-between">
          <button type="button" aria-label="Previous month" onClick={() => setMonth((m) => addMonths(m, -1))} className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"><ChevronLeft className="h-4 w-4" /></button>
          <span className="text-sm font-semibold">{format(month, "MMMM yyyy")}</span>
          <button type="button" aria-label="Next month" onClick={() => setMonth((m) => addMonths(m, 1))} className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"><ChevronRight className="h-4 w-4" /></button>
        </div>
        <div className="grid grid-cols-7 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => <div key={d} className="py-1">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-0.5" onKeyDown={moveDay} role="grid" aria-label={format(month, "MMMM yyyy")}>
          {days.map((d) => {
            const isSel = !!selected && isSameDay(d, selected);
            const out = !isSameMonth(d, month);
            const blocked = (minD && d < minD) || (maxD && d > maxD);
            return (<button key={d.toISOString()} type="button" data-day={format(d, 'yyyy-MM-dd')} tabIndex={isSameDay(d, activeDay) ? 0 : -1} aria-label={format(d, 'EEEE, MMMM d, yyyy')} aria-pressed={isSel} disabled={!!blocked} onClick={() => pick(d)} className={cn("flex h-9 items-center justify-center rounded-md text-sm transition-colors", out && "text-slate-400 dark:text-slate-600", !isSel && !blocked && "hover:bg-slate-100 dark:hover:bg-slate-800", isSameDay(d, today) && !isSel && "border border-teal-500/60 font-semibold", isSel && "bg-teal-600 font-semibold text-white", blocked && "cursor-not-allowed opacity-30")}>{format(d, "d")}</button>);
          })}
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 dark:border-slate-700">
          <button type="button" onClick={() => pick(new Date())} className="rounded-md px-2 py-1.5 text-sm font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/40">Today</button>
          <button type="button" onClick={() => { emit(""); setOpen(false); }} className="rounded-md px-2 py-1.5 text-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">Clear</button>
        </div>
      </FloatingPanel>
    </div>);
});
DateField.displayName = "DateField";

/** Accepts 2026-12-31, 31/12/2026, 31-12-2026 or 31.12.2026 (rejects impossible dates like 31/02). */
function parseTyped(text: string): Date | null {
    const t = text.trim();
    let y: number, mo: number, d: number;
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
    else return null;
    const date = new Date(y, mo - 1, d);
    return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d ? date : null;
}

function parseTime(v?: string): { h: number; m: number } | null {
    const m = /^(\d{1,2}):(\d{2})/.exec(v ?? "");
    return m ? { h: Number(m[1]), m: Number(m[2]) } : null;
}

const TimeField = React.forwardRef<HTMLInputElement, FieldProps>(({ className, id, value, defaultValue, disabled, placeholder, ...rest }, forwardedRef) => {
    const { ref, current, emit } = useHiddenInput(forwardedRef, value, defaultValue);
    const triggerRef = React.useRef<HTMLButtonElement>(null);
    const [open, setOpen] = React.useState(false);
    const close = React.useCallback(() => setOpen(false), []);
    const t = parseTime(current);
    const h12 = t ? (t.h % 12 === 0 ? 12 : t.h % 12) : null;
    const pm = t ? t.h >= 12 : false;
    const write = (hour12: number, minute: number, isPm: boolean) => emit(`${String((hour12 % 12) + (isPm ? 12 : 0)).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
    const base = { h: h12 ?? 9, m: t?.m ?? 0, pm: t ? pm : false };
    const { layout, all } = splitLayoutClasses(className);
    const label = t ? format(new Date(2000, 0, 1, t.h, t.m), "h:mm a") : "";
    const col = "max-h-48 overflow-y-auto px-1";
    const reveal = (active: boolean) => (el: HTMLButtonElement | null) => { if (active && el) el.scrollIntoView({ block: "nearest" }); };
    const cell = (active: boolean) => cn("flex h-9 w-full items-center justify-center rounded-md text-sm", active ? "bg-teal-600 font-semibold text-white" : "hover:bg-slate-100 dark:hover:bg-slate-800");
    const minutes = Array.from({ length: 12 }, (_, i) => i * 5);
    return (<div className={cn("relative", layout)}>
      <input ref={ref} type="text" value={value as string | undefined} defaultValue={defaultValue} tabIndex={-1} aria-hidden="true" className="pointer-events-none absolute h-0 w-0 opacity-0" {...rest} />
      <button ref={triggerRef} id={id} type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={cn(triggerClass, all)}>
        <span className={cn("truncate", !t && "text-slate-400 dark:text-slate-500")}>{label || placeholder || "Select time"}</span>
        <Clock className="h-4 w-4 shrink-0 text-slate-400" />
      </button>
      <FloatingPanel open={open} onClose={close} triggerRef={triggerRef} desiredHeight={290} minWidth={220} role="dialog" className="p-2">
        <div className="grid grid-cols-3 gap-1">
          <div className={col}>{Array.from({ length: 12 }, (_, i) => i + 1).map((h) => <button key={h} ref={reveal(t !== null && h === h12)} type="button" onClick={() => write(h, base.m, base.pm)} className={cell(t !== null && h === h12)}>{String(h).padStart(2, "0")}</button>)}</div>
          <div className={col}>{(t && t.m % 5 !== 0 ? [...minutes, t.m].sort((a, b) => a - b) : minutes).map((m) => <button key={m} ref={reveal(t !== null && m === t.m)} type="button" onClick={() => write(base.h, m, base.pm)} className={cell(t !== null && m === t.m)}>{String(m).padStart(2, "0")}</button>)}</div>
          <div className="px-1">{["AM", "PM"].map((p) => <button key={p} type="button" onClick={() => write(base.h, base.m, p === "PM")} className={cell(t !== null && (p === "PM") === pm)}>{p}</button>)}</div>
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 dark:border-slate-700">
          <button type="button" onClick={() => { emit(""); setOpen(false); }} className="rounded-md px-2 py-1.5 text-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">Clear</button>
          <button type="button" onClick={() => { if (!t) write(base.h, base.m, base.pm); setOpen(false); }} className="rounded-md px-3 py-1.5 text-sm font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/40">Done</button>
        </div>
      </FloatingPanel>
    </div>);
});
TimeField.displayName = "TimeField";

export { DateField, TimeField };
