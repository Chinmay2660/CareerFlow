import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Check, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type RemotePickerProps<T> = {
    id?: string;
    value: string;
    onChange: (id: string) => void;
    /** unique react-query namespace, e.g. 'jobs' */
    scope: string;
    /** asks the API: `{ q }` for a search, `{ id }` to resolve the selected item */
    fetcher: (params: { q?: string; id?: string }) => Promise<T[]>;
    getId: (item: T) => string;
    getLabel: (item: T) => string;
    getSub?: (item: T) => string;
    placeholder: string;
    clearLabel: string;
    error?: boolean;
};

/** Type-ahead picker: every keystroke (debounced) asks the API, so it works with any number of items. */
export default function RemotePicker<T>({ id, value, onChange, scope, fetcher, getId, getLabel, getSub, placeholder, clearLabel, error }: RemotePickerProps<T>) {
    const [text, setText] = useState('');
    const [debounced, setDebounced] = useState('');
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => { const t = setTimeout(() => setDebounced(text.trim()), 250); return () => clearTimeout(t); }, [text]);
    useEffect(() => {
        if (!open) return;
        const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('mousedown', away);
        return () => document.removeEventListener('mousedown', away);
    }, [open]);
    const results = useQuery({ queryKey: [scope, 'search', debounced], queryFn: () => fetcher({ q: debounced }), enabled: open, staleTime: 30_000 });
    const selected = useQuery({ queryKey: [scope, 'one', value], queryFn: async () => (await fetcher({ id: value }))[0] ?? null, enabled: !!value, staleTime: 5 * 60_000 });
    const list = results.data ?? [];
    const pick = (item: T | null) => { onChange(item ? getId(item) : ''); setText(''); setOpen(false); };

    return (<div ref={box} className="relative">
      <div className={cn('flex min-h-[40px] items-center gap-2 rounded-lg border bg-white px-3 focus-within:ring-2 focus-within:ring-teal-500 dark:bg-transparent', error ? 'border-destructive' : 'border-slate-200 dark:border-slate-700')}>
        <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
        <input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} autoComplete="off"
          value={open ? text : (value ? (selected.data ? getLabel(selected.data) : '…') : '')}
          placeholder={value && !open ? '' : placeholder}
          onFocus={() => { setOpen(true); setText(''); setActive(0); }}
          onChange={(e) => { setText(e.target.value); setActive(0); setOpen(true); }}
          onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(list.length - 1, a + 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
              else if (e.key === 'Enter' && open) { e.preventDefault(); if (list[active]) pick(list[active]); }
              else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
          }}
          className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400" />
        {value && <button type="button" onClick={() => pick(null)} aria-label={clearLabel} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>}
      </div>
      {open && (<ul id={`${id}-list`} role="listbox" className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
        {results.isFetching && list.length === 0 ? <li className="px-3 py-3 text-sm text-slate-500">Searching…</li>
          : list.length === 0 ? <li className="px-3 py-3 text-sm text-slate-500">{debounced ? 'No matches' : 'Nothing here yet'}</li>
          : list.map((item, i) => (<li key={getId(item)} role="option" aria-selected={getId(item) === value}>
              <button type="button" onMouseEnter={() => setActive(i)} onClick={() => pick(item)} className={cn('flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left', i === active && 'bg-slate-100 dark:bg-slate-800')}>
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-900 dark:text-white">{getLabel(item)}</span>{getSub && <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{getSub(item)}</span>}</span>
                {getId(item) === value && <Check className="h-4 w-4 shrink-0 text-teal-600" />}
              </button></li>))}
      </ul>)}
    </div>);
}
