import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Briefcase, CalendarClock, FileText, Phone, Search, Sun, Users } from 'lucide-react';
import { useJobs } from '../hooks/useJobs';
import { useHrContacts } from '../hooks/useHrContacts';
import { useAllInterviews } from '../hooks/useAllInterviews';
import { useResumes } from '../hooks/useResumes';
import { cn } from '@/lib/utils';

export const OPEN_PALETTE_EVENT = 'open-command-palette';

type Result = { id: string; group: string; title: string; sub?: string; to: string; icon: typeof Briefcase };

const PAGES: Result[] = [
    { id: 'p-dash', group: 'Go to', title: 'Dashboard', to: '/dashboard', icon: Sun },
    { id: 'p-board', group: 'Go to', title: 'Job board', to: '/dashboard/board', icon: Briefcase },
    { id: 'p-int', group: 'Go to', title: 'Interviews', to: '/dashboard/interviews', icon: Users },
    { id: 'p-hr', group: 'Go to', title: 'HR contacts', to: '/dashboard/hr-contacts', icon: Phone },
    { id: 'p-res', group: 'Go to', title: 'Resumes', to: '/dashboard/resumes', icon: FileText },
    { id: 'p-new', group: 'Do', title: 'Add a job', to: '/dashboard/jobs/new', icon: Briefcase },
];

/** Cmd/Ctrl+K: search jobs, interviews, recruiters, resumes and pages from anywhere. Uses the data already on the device. */
export default function CommandPalette() {
    const navigate = useNavigate();
    const { jobs = [] } = useJobs();
    const { hrContacts = [] } = useHrContacts();
    const { data: interviews = [] } = useAllInterviews();
    const { resumes = [] } = useResumes();
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');
    const [active, setActive] = useState(0);
    const listRef = useRef<HTMLUListElement>(null);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); setQ(''); setActive(0); }
        };
        const onOpen = () => { setOpen(true); setQ(''); setActive(0); };
        document.addEventListener('keydown', onKey);
        window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
        return () => { document.removeEventListener('keydown', onKey); window.removeEventListener(OPEN_PALETTE_EVENT, onOpen); };
    }, []);

    const results = useMemo<Result[]>(() => {
        const s = q.trim().toLowerCase();
        const has = (...v: (string | undefined)[]) => v.some((x) => x?.toLowerCase().includes(s));
        if (!s) return PAGES;
        const out: Result[] = [];
        jobs.filter((j) => has(j.companyName, j.role, j.location)).slice(0, 6)
            .forEach((j) => out.push({ id: `j-${j._id}`, group: 'Applications', title: `${j.companyName} · ${j.role}`, sub: j.location, to: `/dashboard/jobs/${j._id}/edit`, icon: Briefcase }));
        const jobName = (id: string) => jobs.find((j) => j._id === id)?.companyName ?? '';
        interviews.filter((i) => has(i.stage, jobName(i.jobId), i.interviewers, i.location)).slice(0, 5)
            .forEach((i) => out.push({ id: `i-${i._id}`, group: 'Interviews', title: `${jobName(i.jobId) || 'Interview'} · ${i.stage}`, sub: new Date(i.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), to: '/dashboard/interviews', icon: CalendarClock }));
        hrContacts.filter((c) => has(c.hrName, c.companyName, c.email, c.phone)).slice(0, 5)
            .forEach((c) => out.push({ id: `c-${c._id}`, group: 'Recruiters', title: c.hrName || c.companyName || 'Contact', sub: c.companyName, to: `/dashboard/hr-contacts?contact=${c._id}`, icon: Phone }));
        resumes.filter((r) => has(r.name)).slice(0, 3)
            .forEach((r) => out.push({ id: `r-${r._id}`, group: 'Resumes', title: r.name, to: '/dashboard/resumes', icon: FileText }));
        PAGES.filter((p) => has(p.title)).forEach((p) => out.push(p));
        return out;
    }, [q, jobs, interviews, hrContacts, resumes]);

    useEffect(() => { listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' }); }, [active]);
    if (!open || typeof document === 'undefined') return null;
    const go = (r: Result | undefined) => { if (!r) return; setOpen(false); navigate(r.to); };
    return createPortal(<div className="fixed inset-0 z-[10100] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Search">
      <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} aria-hidden />
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 dark:border-slate-800">
          <Search className="h-5 w-5 shrink-0 text-slate-400" aria-hidden />
          <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} placeholder="Search applications, interviews, recruiters, resumes…" aria-label="Search everything"
            onKeyDown={(e) => {
                if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)); }
                else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
                else if (e.key === 'Enter') { e.preventDefault(); go(results[active]); }
                else if (e.key === 'Escape') { setOpen(false); }
            }} className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400" />
          <kbd className="hidden rounded border border-slate-200 px-1.5 py-0.5 text-xs text-slate-500 dark:border-slate-700 sm:block">Esc</kbd>
        </div>
        <ul ref={listRef} role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-slate-500">Nothing matches “{q}”</li>}
          {results.map((r, i) => {
            const header = i === 0 || results[i - 1].group !== r.group ? r.group : null;
            return (<li key={r.id} role="option" aria-selected={i === active}>
              {header && <p className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{header}</p>}
              <button type="button" data-i={i} onMouseEnter={() => setActive(i)} onClick={() => go(r)} className={cn('flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left', i === active && 'bg-slate-100 dark:bg-slate-800')}>
                <r.icon className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900 dark:text-white">{r.title}</span>
                {r.sub && <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{r.sub}</span>}
              </button></li>);
          })}
        </ul>
      </div>
    </div>, document.body);
}
