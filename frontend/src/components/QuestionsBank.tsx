import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Search } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Input } from './ui/input';
import { InterviewRound, Job } from '../types';

/** Every question you were asked, across all interviews, searchable: great for prepping the next round. */
export default function QuestionsBank({ open, onOpenChange, interviews, jobs }: { open: boolean; onOpenChange: (o: boolean) => void; interviews: InterviewRound[]; jobs: Job[] }) {
    const [q, setQ] = useState('');
    const rows = useMemo(() => interviews.flatMap((i) => (i.questions ?? []).map((x) => ({
        key: `${i._id}-${x._id ?? x.question}`, question: x.question, answer: x.answer, stage: i.stage, date: i.date,
        company: jobs.find((j) => j._id === i.jobId)?.companyName ?? 'Unknown',
    }))).sort((a, b) => b.date.localeCompare(a.date)), [interviews, jobs]);
    const shown = useMemo(() => {
        const s = q.trim().toLowerCase();
        return s ? rows.filter((r) => [r.question, r.answer, r.company, r.stage].some((v) => v?.toLowerCase().includes(s))) : rows;
    }, [rows, q]);
    return (<Dialog open={open} onOpenChange={onOpenChange} side="right">
      <DialogContent onClose={() => onOpenChange(false)}>
        <DialogHeader><DialogTitle>Questions bank</DialogTitle><DialogDescription>{rows.length} question{rows.length === 1 ? '' : 's'} from your interviews</DialogDescription></DialogHeader>
        <div className="relative mt-4"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions, answers or companies" className="h-10 pl-9" aria-label="Search questions" /></div>
        {shown.length === 0 ? <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">{rows.length === 0 ? 'Questions you add to an interview show up here.' : 'No questions match.'}</p>
          : <ul className="mt-4 space-y-3">{shown.map((r) => (<li key={r.key} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <p className="text-sm font-medium text-slate-900 dark:text-white">{r.question}</p>
              {r.answer && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{r.answer}</p>}
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{r.company} · {r.stage} · {format(new Date(r.date), 'MMM d, yyyy')}</p>
            </li>))}</ul>}
      </DialogContent>
    </Dialog>);
}
