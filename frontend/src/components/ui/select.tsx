import * as React from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { FloatingPanel, mergeRefs, setNativeValue, splitLayoutClasses, triggerClass, watchValueAssignments } from "./floating";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
}

type Opt = { value: string; label: string; disabled?: boolean };

function readOptions(children: React.ReactNode): Opt[] {
    const out: Opt[] = [];
    React.Children.forEach(children, (child) => {
        if (!React.isValidElement(child)) return;
        const props = child.props as { value?: string | number; children?: React.ReactNode; disabled?: boolean };
        if (child.type === React.Fragment) {
            out.push(...readOptions(props.children));
            return;
        }
        const label = React.Children.toArray(props.children).join("");
        out.push({ value: props.value !== undefined ? String(props.value) : label, label, disabled: props.disabled });
    });
    return out;
}

/**
 * Custom dropdown with the same API as a native <select> (<option> children, value/onChange,
 * react-hook-form register). A hidden native select keeps form semantics and values in sync.
 */
const Select = React.forwardRef<HTMLSelectElement, SelectProps>(({ className, children, value, defaultValue, onChange, disabled, id, name, ...rest }, ref) => {
    const nativeRef = React.useRef<HTMLSelectElement | null>(null);
    const triggerRef = React.useRef<HTMLButtonElement>(null);
    const listRef = React.useRef<HTMLDivElement>(null);
    const [open, setOpen] = React.useState(false);
    const [uncontrolled, setUncontrolled] = React.useState<string>(defaultValue !== undefined ? String(defaultValue) : "");
    const [active, setActive] = React.useState(0);
    const [query, setQuery] = React.useState('');
    const allOptions = React.useMemo(() => readOptions(children), [children]);
    const showSearch = allOptions.length > 8;
    const options = React.useMemo(() => {
        const q = query.trim().toLowerCase();
        return q ? allOptions.filter((o) => o.label.toLowerCase().includes(q)) : allOptions;
    }, [allOptions, query]);
    const controlled = value !== undefined;
    const current = controlled ? String(value) : uncontrolled;
    const selected = allOptions.find((o) => o.value === current) ?? (current === "" ? allOptions.find((o) => o.value === "") : undefined);
    const attach = React.useCallback((el: HTMLSelectElement | null) => {
        nativeRef.current = el;
        if (!el) return;
        watchValueAssignments(el, (v) => setUncontrolled(v));
        setUncontrolled((prev) => (el.value !== prev ? el.value : prev));
    }, []);
    const mergedRef = React.useMemo(() => mergeRefs<HTMLSelectElement>(attach, ref), [attach, ref]);
    // Keep display in sync after options render (native select resolves its value from the options).
    React.useLayoutEffect(() => {
        const el = nativeRef.current;
        if (el && !controlled && el.value !== uncontrolled) setUncontrolled(el.value);
    });
    const close = React.useCallback(() => setOpen(false), []);
    const choose = (opt: Opt) => {
        if (opt.disabled) return;
        const el = nativeRef.current;
        if (el) {
            setNativeValue(el, opt.value);
            el.dispatchEvent(new Event("change", { bubbles: true }));
        }
        if (!controlled) setUncontrolled(opt.value);
        setOpen(false);
        triggerRef.current?.focus();
    };
    const openList = () => {
        if (disabled) return;
        setQuery('');
        const idx = allOptions.findIndex((o) => o.value === current);
        setActive(idx >= 0 ? idx : 0);
        setOpen(true);
    };
    const move = (dir: 1 | -1) => {
        setActive((i) => {
            let n = i;
            for (let k = 0; k < options.length; k++) {
                n = (n + dir + options.length) % options.length;
                if (!options[n].disabled) return n;
            }
            return i;
        });
    };
    const onKeyDown = (e: React.KeyboardEvent) => {
        if (!open) {
            if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
                e.preventDefault();
                openList();
            }
            return;
        }
        if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
        else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (options[active]) choose(options[active]); }
        else if (e.key === "Tab") setOpen(false);
        else if (e.key.length === 1 && !showSearch) {
            const i = options.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(e.key.toLowerCase()));
            if (i >= 0) setActive(i);
        }
    };
    React.useEffect(() => {
        if (open) listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
    }, [active, open]);
    const { layout, all } = splitLayoutClasses(className);
    const isPlaceholder = !selected || selected.value === "";
    return (<div className={cn("relative", layout)}>
      <select ref={mergedRef} name={name} value={controlled ? value : undefined} defaultValue={controlled ? undefined : defaultValue} onChange={onChange} disabled={disabled} tabIndex={-1} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full opacity-0" {...rest}>
        {children}
      </select>
      <button ref={triggerRef} id={id} type="button" disabled={disabled} role="combobox" aria-haspopup="listbox" aria-expanded={open} onClick={() => (open ? setOpen(false) : openList())} onKeyDown={onKeyDown} className={cn(triggerClass, all)}>
        <span className={cn("truncate", isPlaceholder && "text-slate-400 dark:text-slate-500")}>{selected?.label || "Select…"}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform", open && "rotate-180")} />
      </button>
      <FloatingPanel open={open} onClose={close} triggerRef={triggerRef} desiredHeight={260} panelRef={listRef} role="listbox" onKeyDown={onKeyDown} className="p-1">
        {showSearch && (<div className="sticky -top-1 z-10 -mx-1 -mt-1 mb-1 border-b border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
            <input autoFocus value={query} onChange={(e) => { setQuery(e.target.value); setActive(0); }} placeholder="Search…" aria-label="Search options" className="h-9 w-full rounded-md border border-slate-300 bg-transparent px-2 text-sm outline-none focus:border-teal-500 dark:border-slate-700" />
          </div>)}
        {options.length === 0 && <div className="px-3 py-2 text-sm text-slate-500">No matches</div>}
        {options.map((opt, i) => (<div key={`${opt.value}-${i}`} role="option" data-index={i} aria-selected={opt.value === current} aria-disabled={opt.disabled} onMouseEnter={() => setActive(i)} onClick={() => choose(opt)} className={cn("flex cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2 text-sm", i === active && "bg-slate-100 dark:bg-slate-800", opt.value === current && "font-medium text-teal-700 dark:text-teal-300", opt.disabled && "cursor-not-allowed opacity-50")}>
            <span className="truncate">{opt.label || "—"}</span>
            {opt.value === current && <Check className="h-4 w-4 shrink-0" />}
          </div>))}
      </FloatingPanel>
    </div>);
});
Select.displayName = "Select";
export { Select };
