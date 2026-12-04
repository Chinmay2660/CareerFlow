import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Column } from '../types';

/**
 * Progress stepper: a dot per board stage joined by a line, filled up to the job's current stage.
 * Labels wrap under the dots so nothing is truncated; clicking a stage moves the job there
 * (the same action as dragging the card on the board).
 */
export default function StagePipeline({ columns, currentId, onSelect, dimmed = false }: { columns: Column[]; currentId: string; onSelect: (columnId: string) => void; dimmed?: boolean }) {
    const sorted = [...columns].sort((a, b) => a.order - b.order);
    const currentIdx = sorted.findIndex((c) => c._id === currentId);
    const fill = (on: boolean) => (on && !dimmed ? 'bg-teal-500' : 'bg-slate-200 dark:bg-slate-700');
    return (<ol className="flex overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Application stage">
      {sorted.map((c, i) => {
        const done = i < currentIdx;
        const current = i === currentIdx;
        return (<li key={c._id} className="relative min-w-[72px] flex-1">
          {i > 0 && <span aria-hidden className={cn('absolute left-0 top-[13px] h-0.5 w-1/2', fill(i <= currentIdx))} />}
          {i < sorted.length - 1 && <span aria-hidden className={cn('absolute right-0 top-[13px] h-0.5 w-1/2', fill(i < currentIdx))} />}
          <button type="button" onClick={() => onSelect(c._id)} aria-current={current ? 'step' : undefined} title={`Move to ${c.title}`}
            className="group relative flex w-full flex-col items-center gap-1.5 rounded-md px-1 py-0.5 focus-visible:ring-2 focus-visible:ring-teal-500">
            <span className={cn('flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors',
              dimmed ? 'border-slate-300 bg-slate-100 dark:border-slate-600 dark:bg-slate-800'
                : done ? 'border-teal-500 bg-teal-500 text-white'
                : current ? 'border-teal-500 bg-white ring-4 ring-teal-500/25 dark:bg-slate-900'
                : 'border-slate-300 bg-white group-hover:border-teal-400 dark:border-slate-600 dark:bg-slate-900')}>
              {done && !dimmed ? <Check className="h-3.5 w-3.5" /> : current && !dimmed ? <span className="h-2.5 w-2.5 rounded-full bg-teal-500" /> : null}
            </span>
            <span className={cn('text-center text-xs leading-tight', current && !dimmed ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400')}>{c.title}</span>
          </button>
        </li>);
      })}
    </ol>);
}
