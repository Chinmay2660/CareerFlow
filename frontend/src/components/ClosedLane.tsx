import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, RotateCcw } from 'lucide-react';
import { Job } from '../types';
import { useJobs } from '../hooks/useJobs';
import { useColumns } from '../hooks/useColumns';
import JobDetailsDialog from './JobDetailsDialog';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';

/** Rejected, ghosted or withdrawn applications live here, out of the stage columns, but one click away. */
export default function ClosedLane({ jobs }: { jobs: Job[] }) {
    const { updateJob } = useJobs();
    const { columns = [] } = useColumns();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState<Job | null>(null);
    if (jobs.length === 0) return null;
    const stage = (id: string) => columns.find((c) => c._id === id)?.title ?? '';
    return (<section className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" aria-label="Closed applications">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-[52px] w-full items-center justify-between gap-3 px-5 py-3 text-left">
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <span className="h-2 w-2 rounded-full bg-slate-400" />Closed
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">{jobs.length}</span>
          <span className="hidden text-xs font-normal text-slate-500 dark:text-slate-400 sm:inline">rejected, no response, withdrawn</span>
        </span>
        <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (<ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
        {jobs.map((job) => (<li key={job._id} className="flex items-center gap-3 px-5 py-3">
          <button type="button" onClick={() => setSelected(job)} className="min-w-0 flex-1 text-left">
            <span className="block truncate text-sm font-medium text-slate-700 dark:text-slate-200">{job.companyName} <span className="font-normal text-slate-500 dark:text-slate-400">· {job.role}</span></span>
            <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{job.closeReason || 'Closed'}{stage(job.columnId) ? ` · reached ${stage(job.columnId)}` : ''}</span>
          </button>
          <Button variant="outline" size="sm" className="h-9 shrink-0 gap-1.5" onClick={() => updateJob({ id: job._id, outcome: 'open' })}><RotateCcw className="h-3.5 w-3.5" />Reopen</Button>
        </li>))}
      </ul>)}
      <JobDetailsDialog job={selected} open={!!selected} onOpenChange={(o) => { if (!o) setSelected(null); }} onEdit={(j) => { setSelected(null); navigate(`/dashboard/jobs/${j._id}/edit`); }} />
    </section>);
}
