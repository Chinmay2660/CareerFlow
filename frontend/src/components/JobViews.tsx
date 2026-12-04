import { memo, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { format, isPast, isToday } from 'date-fns';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Select } from './ui/select';
import { useJobs } from '../hooks/useJobs';
import { CLOSE_REASONS } from '../lib/jobOutcome';
import JobDetailsDialog from './JobDetailsDialog';
import JobSummary from './JobSummary';
import { useColumns } from '../hooks/useColumns';
import { useAllInterviews } from '../hooks/useAllInterviews';
import { getInterviewDate, isInterviewPast } from '../lib/interviewUtils';
import { getJobOutcome, outcomeChipClass } from '../lib/jobOutcome';
import { getOfferColumnIds } from '../lib/jobFilters';
import { formatPay } from '../lib/money';
import { Job } from '../types';
import { cn } from '@/lib/utils';
import { chipColors } from '../lib/color';

/** Opens the details dialog for a job, and the edit form from there. Shared by the grid and table views. */
function useJobOpener() {
    const [selected, setSelected] = useState<Job | null>(null);
    const navigate = useNavigate();
    const dialogs = (<JobDetailsDialog job={selected} open={!!selected} onOpenChange={(o) => { if (!o) setSelected(null); }} onEdit={(j) => { setSelected(null); navigate(`/dashboard/jobs/${j._id}/edit`); }} />);
    return { open: setSelected, dialogs };
}

const EmptyView = () => <p className="rounded-xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">No jobs match these filters.</p>;

export const JobGrid = memo(function JobGrid({ jobs }: { jobs: Job[] }) {
    const { open, dialogs } = useJobOpener();
    if (jobs.length === 0) return <EmptyView />;
    return (<>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {jobs.map((job) => (<button key={job._id} type="button" onClick={() => open(job)} className="rounded-xl border border-slate-200 bg-white p-4 text-left transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-700 dark:bg-slate-900">
            <JobSummary job={job} />
          </button>))}
      </div>
      {dialogs}
    </>);
});

type SortKey = 'company' | 'stage' | 'applied' | 'next';

export const JobTable = memo(function JobTable({ jobs }: { jobs: Job[] }) {
    const { open, dialogs } = useJobOpener();
    const { columns = [] } = useColumns();
    const { data: interviews = [] } = useAllInterviews();
    const { moveJob, updateJob, deleteJob } = useJobs();
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'next', dir: 1 });
    const offerIds = useMemo(() => getOfferColumnIds(columns), [columns]);
    const rows = useMemo(() => {
        const stageOrder = new Map(columns.map((c) => [c._id, c.order]));
        const stageTitle = new Map(columns.map((c) => [c._id, c]));
        return jobs.map((job) => {
            const upcoming = interviews
                .filter((i) => i.jobId === job._id && i.status === 'pending' && !isInterviewPast(i))
                .map((i) => getInterviewDate(i).getTime());
            const follow = job.nextActionDate ? new Date(job.nextActionDate).getTime() : Infinity;
            const nextTs = Math.min(follow, ...(upcoming.length ? upcoming : [Infinity]));
            return { job, column: stageTitle.get(job.columnId), order: stageOrder.get(job.columnId) ?? 0, nextTs, nextIsInterview: upcoming.length > 0 && Math.min(...upcoming) <= follow };
        });
    }, [jobs, columns, interviews]);
    const sorted = useMemo(() => [...rows].sort((a, b) => {
        const v = sort.key === 'company' ? a.job.companyName.localeCompare(b.job.companyName)
            : sort.key === 'stage' ? a.order - b.order
            : sort.key === 'applied' ? new Date(a.job.appliedDate ?? 0).getTime() - new Date(b.job.appliedDate ?? 0).getTime()
            : (a.nextTs === b.nextTs ? 0 : a.nextTs < b.nextTs ? -1 : 1);
        return v * sort.dir;
    }), [rows, sort]);
    if (jobs.length === 0) return <EmptyView />;
    const ids = [...selected].filter((id) => jobs.some((j) => j._id === id));
    const allSelected = ids.length === jobs.length;
    const toggle = (id: string) => setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    const clearSel = () => { setSelected(new Set()); setConfirmDelete(false); };
    const summary = (verb: string) => toast.success(`${ids.length} job${ids.length === 1 ? '' : 's'} ${verb}`, { id: 'bulk' });
    const bulkMove = (columnId: string) => { ids.forEach((id) => moveJob({ id, columnId })); summary('moved'); clearSel(); };
    const bulkClose = (reason: string) => { ids.forEach((id) => updateJob({ id, silent: true, outcome: 'closed', closeReason: reason })); summary('closed'); clearSel(); };
    const bulkDelete = () => { ids.forEach((id) => deleteJob({ id, silent: true })); summary('deleted'); clearSel(); };
    const head = (children: string, k?: SortKey) => (
      <th key={children} scope="col" aria-sort={k && sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {k ? (<button type="button" onClick={() => setSort((s) => ({ key: k, dir: s.key === k ? (s.dir === 1 ? -1 : 1) : 1 }))} className="inline-flex items-center gap-1 uppercase hover:text-slate-900 dark:hover:text-white">
            {children}{sort.key === k && (sort.dir === 1 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
          </button>) : children}
      </th>);
    return (<>
      {ids.length > 0 && (<div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-teal-300 bg-teal-50 p-3 dark:border-teal-800 dark:bg-teal-950/30" role="toolbar" aria-label="Bulk actions">
          <span className="mr-1 text-sm font-medium">{ids.length} selected</span>
          <Select value="" onChange={(e) => e.target.value && bulkMove(e.target.value)} aria-label="Move selected to stage" className="h-10 w-44">
            <option value="">Move to stage…</option>
            {[...columns].sort((a, b) => a.order - b.order).map((c) => <option key={c._id} value={c._id}>{c.title}</option>)}
          </Select>
          <Select value="" onChange={(e) => e.target.value && bulkClose(e.target.value)} aria-label="Close selected" className="h-10 w-44">
            <option value="">Close as…</option>
            {CLOSE_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </Select>
          {confirmDelete ? (<>
              <span className="text-sm text-red-700 dark:text-red-300">Delete {ids.length} job{ids.length === 1 ? '' : 's'} and their interviews?</span>
              <Button type="button" size="sm" variant="destructive" onClick={bulkDelete}>Yes, delete</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>Keep</Button>
            </>) : (<Button type="button" size="sm" variant="ghost" className="text-red-600 hover:bg-red-50 dark:text-red-400" onClick={() => setConfirmDelete(true)}><Trash2 className="mr-1.5 h-4 w-4" />Delete</Button>)}
          <Button type="button" size="sm" variant="ghost" className="ml-auto" onClick={clearSel}>Clear</Button>
        </div>)}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/60">
            <tr><th scope="col" className="w-10 px-4 py-3"><Checkbox aria-label="Select all jobs" checked={allSelected ? true : selected.size > 0 ? "indeterminate" : false} onCheckedChange={() => setSelected(allSelected ? new Set() : new Set(jobs.map((j) => j._id)))} /></th>{[head('Company', 'company'), head('Stage', 'stage'), head('Status'), head('Next', 'next'), head('Applied', 'applied'), head('CTC'), head('Priority')]}</tr>
          </thead>
          <tbody>
            {sorted.map(({ job, column, nextTs, nextIsInterview }) => {
              const outcome = getJobOutcome(job, offerIds);
              return (<tr key={job._id} onClick={() => open(job)} className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50">
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}><Checkbox aria-label={`Select ${job.companyName}`} checked={selected.has(job._id)} onCheckedChange={() => toggle(job._id)} /></td>
                <td className="px-4 py-3"><button type="button" onClick={(e) => { e.stopPropagation(); open(job); }} className="text-left"><span className="block font-medium text-slate-900 dark:text-white">{job.companyName}</span><span className="block text-xs text-slate-500 dark:text-slate-400">{job.role}</span></button></td>
                <td className="px-4 py-3">{column && <span className="rounded px-2 py-0.5 text-xs font-medium" style={chipColors(column.color || '#14b8a6')}>{column.title}</span>}</td>
                <td className="px-4 py-3"><span className={cn('rounded px-2 py-0.5 text-xs', outcome.kind === 'open' ? 'text-slate-500 dark:text-slate-400' : cn('font-medium', outcomeChipClass(outcome.kind)))}>{outcome.label}</span></td>
                <td className="px-4 py-3 text-xs">{Number.isFinite(nextTs) ? <span className={cn('font-medium', nextIsInterview ? 'text-teal-700 dark:text-teal-300' : isPast(new Date(nextTs)) && !isToday(new Date(nextTs)) ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400')}>{nextIsInterview ? 'Interview ' : 'Follow up '}{format(new Date(nextTs), 'MMM d')}</span> : <span className="text-slate-400">—</span>}</td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{job.appliedDate ? format(new Date(job.appliedDate), 'MMM d, yyyy') : '—'}</td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{job.ctcMin || job.ctcMax ? `${formatPay(job.ctcMin, job.currency, job.payPeriod)} – ${formatPay(job.ctcMax, job.currency, job.payPeriod)}` : '—'}</td>
                <td className="px-4 py-3 text-xs capitalize text-slate-600 dark:text-slate-300">{job.priority || '—'}</td>
              </tr>);
            })}
          </tbody>
        </table>
      </div>
      {dialogs}
    </>);
});
