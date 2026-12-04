import { Columns3, LayoutGrid, Search, Table2, X } from 'lucide-react';
import { Input } from './ui/input';
import { Select } from './ui/select';
import { Button } from './ui/button';
import { Column } from '../types';
import { DEFAULT_KANBAN_FILTERS, KanbanFilterState } from '../lib/jobFilters';
import { cn } from '@/lib/utils';

export type BoardView = 'kanban' | 'table' | 'grid';

interface KanbanFiltersProps {
    filters: KanbanFilterState;
    onChange: (filters: KanbanFilterState) => void;
    columns: Column[];
    view: BoardView;
    onViewChange: (view: BoardView) => void;
}

const VIEWS = [['kanban', 'Board', Columns3], ['table', 'Table', Table2], ['grid', 'Grid', LayoutGrid]] as const;

/** One toolbar: view switch, search, filters. The Stage filter only appears where stages aren't already columns. */
export default function KanbanFilters({ filters, onChange, columns, view, onViewChange }: KanbanFiltersProps) {
    const hasActiveFilters = filters.search || filters.columnId
        || filters.hasUpcomingInterview || filters.offerStageOnly || filters.followUpDue;
    const update = (patch: Partial<KanbanFilterState>) => onChange({ ...filters, ...patch });
    return (
        <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex shrink-0 rounded-lg border border-slate-200 p-0.5 dark:border-slate-700" role="group" aria-label="Board view">
                {VIEWS.map(([key, label, Icon]) => (
                    <button key={key} type="button" aria-pressed={view === key} onClick={() => onViewChange(key)}
                        className={cn('inline-flex min-h-[36px] items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors',
                            view === key ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800')}>
                        <Icon className="h-4 w-4" /><span className="hidden sm:inline">{label}</span>
                    </button>
                ))}
            </div>
            <div className="relative min-w-[180px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input id="job-search" type="search" aria-label="Search jobs" placeholder="Search company, role…  ( / )" value={filters.search}
                    onChange={(e) => update({ search: e.target.value })} className="h-10 pl-9" />
            </div>
            {view !== 'kanban' && (
                <Select value={filters.columnId} onChange={(e) => update({ columnId: e.target.value })} aria-label="Stage" className="h-10 w-40 shrink-0">
                    <option value="">All stages</option>
                    {columns.map((col) => (<option key={col._id} value={col._id}>{col.title}</option>))}
                </Select>
            )}
            {hasActiveFilters && (
                <Button type="button" variant="ghost" onClick={() => onChange(DEFAULT_KANBAN_FILTERS)} className="h-10 shrink-0 gap-1">
                    <X className="h-3.5 w-3.5" />Clear
                </Button>
            )}
            <div className="flex w-full flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Quick filters</span>
                {([['followUpDue', 'Follow-up due'], ['hasUpcomingInterview', 'Upcoming interview'], ['offerStageOnly', 'Offer stage']] as const).map(([key, label]) => (
                    <button key={key} type="button" aria-pressed={filters[key]} onClick={() => update({ [key]: !filters[key] } as Partial<KanbanFilterState>)}
                        className={cn('inline-flex min-h-[32px] items-center rounded-full border px-3 text-sm font-medium transition-colors', filters[key] ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800')}>{label}</button>
                ))}
            </div>
        </div>
    );
}
