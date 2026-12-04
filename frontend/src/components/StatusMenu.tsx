import * as React from 'react';
import { Ban, Check, ChevronDown, Ghost, PartyPopper, Undo2, XCircle } from 'lucide-react';
import { FloatingPanel, triggerClass } from './ui/floating';
import { Column } from '../types';
import { cn } from '@/lib/utils';

export type StatusChoice = { kind: 'stage'; columnId: string } | { kind: 'accepted' } | { kind: 'closed'; reason: string };

const ENDED: { label: string; reason: string; icon: React.ReactNode }[] = [
    { label: 'Withdrawn', reason: 'Withdrew', icon: <Undo2 className="h-4 w-4" /> },
    { label: 'Ghosted', reason: 'No response', icon: <Ghost className="h-4 w-4" /> },
    { label: 'Rejected', reason: 'Rejected', icon: <XCircle className="h-4 w-4" /> },
    { label: 'Position closed', reason: 'Position closed', icon: <Ban className="h-4 w-4" /> },
    { label: 'Offer declined', reason: 'Offer declined', icon: <XCircle className="h-4 w-4" /> },
];

/** One searchable status list: board stages first, then how an application can end (same idea as most trackers). */
export default function StatusMenu({ columns, currentColumnId, outcome, closeReason, onChoose }: {
    columns: Column[]; currentColumnId: string; outcome: string; closeReason: string; onChoose: (c: StatusChoice) => void;
}) {
    const triggerRef = React.useRef<HTMLButtonElement>(null);
    const [open, setOpen] = React.useState(false);
    const [query, setQuery] = React.useState('');
    const close = React.useCallback(() => setOpen(false), []);
    const stages = [...columns].sort((a, b) => a.order - b.order);
    const items = [
        ...stages.map((c) => ({ key: c._id, label: c.title, icon: <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color || '#14b8a6' }} />, choice: { kind: 'stage', columnId: c._id } as StatusChoice, active: outcome !== 'closed' && outcome !== 'accepted' && c._id === currentColumnId })),
        { key: 'accepted', label: 'Offer accepted', icon: <PartyPopper className="h-4 w-4" />, choice: { kind: 'accepted' } as StatusChoice, active: outcome === 'accepted' },
        ...ENDED.map((e) => ({ key: e.reason, label: e.label, icon: e.icon, choice: { kind: 'closed', reason: e.reason } as StatusChoice, active: outcome === 'closed' && closeReason === e.reason })),
    ];
    const shown = items.filter((i) => i.label.toLowerCase().includes(query.trim().toLowerCase()));
    const current = items.find((i) => i.active) ?? (outcome === 'closed' ? { label: closeReason || 'Closed' } : { label: stages.find((c) => c._id === currentColumnId)?.title ?? 'Status' });
    return (<div className="relative w-full sm:w-64">
      <button ref={triggerRef} type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => { setQuery(''); setOpen((o) => !o); }} className={cn(triggerClass, 'min-h-[40px]')}>
        <span className="truncate font-medium">{current.label}</span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-180')} />
      </button>
      <FloatingPanel open={open} onClose={close} triggerRef={triggerRef} desiredHeight={340} role="listbox" className="p-1">
        <div className="sticky top-0 -mx-1 -mt-1 mb-1 border-b border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-slate-900">
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search status…" aria-label="Search status" className="h-9 w-full rounded-md border border-slate-300 bg-transparent px-2 text-sm outline-none focus:border-teal-500 dark:border-slate-700" />
        </div>
        {shown.length === 0 && <div className="px-3 py-2 text-sm text-slate-500">No matches</div>}
        {shown.map((i) => (<button key={i.key} type="button" role="option" aria-selected={i.active} onClick={() => { onChoose(i.choice); setOpen(false); }}
          className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800', i.active && 'font-medium text-teal-700 dark:text-teal-300')}>
          <span className="flex h-4 w-4 shrink-0 items-center justify-center text-slate-500">{i.icon}</span>
          <span className="flex-1 truncate">{i.label}</span>
          {i.active && <Check className="h-4 w-4 shrink-0" />}
        </button>))}
      </FloatingPanel>
    </div>);
}
