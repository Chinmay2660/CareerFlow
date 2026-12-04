import { gmailComposeHref } from '../lib/phoneNormalize';
import { inHandForCtc } from '../lib/takeHome';
import { deadlineLabel } from '../lib/deadline';
import { memo, useMemo, useState } from 'react';
import { format, startOfDay } from 'date-fns';
import ReactMarkdown from './Markdown';
import { ExternalLink, FileText, Pencil, Phone, Mail, Plus, User, Video } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';
import InterviewFormDialog from './InterviewFormDialog';
import { Button } from './ui/button';
import { Select } from './ui/select';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Trash2 } from 'lucide-react';
import { useJobs } from '../hooks/useJobs';
import StageTimeline from './StageTimeline';
import StagePipeline from './StagePipeline';
import StatusMenu from './StatusMenu';
import { useColumns } from '../hooks/useColumns';
import { useAllInterviews } from '../hooks/useAllInterviews';
import { useResumes } from '../hooks/useResumes';
import { formatInterviewTime, getInterviewDate } from '../lib/interviewUtils';
import { formatPay } from '../lib/money';
import { getJobSourceLabel } from '../lib/jobSources';
import { CLOSE_REASONS, getEditableOutcome, getJobOutcome, outcomeChipClass, OutcomeValue } from '../lib/jobOutcome';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getOfferColumnIds } from '../lib/jobFilters';
import { Column, Job } from '../types';
import { cn } from '@/lib/utils';
import { chipColors } from '../lib/color';

interface JobDetailsDialogProps {
    job: Job | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onEdit: (job: Job) => void;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (<section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{title}</h3>
      {children}
    </section>);
}

const ACTIVITY_LABELS: Record<string, string> = { note: 'Note', call: 'Call', email: 'Email', message: 'Message', other: 'Other' };

/** Stage pipeline (click a stage to move the job) plus the two outcomes that aren't stages: close and accept. */
function StatusControl({ job, columns }: { job: Job; columns: Column[] }) {
    const { updateJob, moveJob } = useJobs();
    const queryClient = useQueryClient();
    const offerColumnIds = getOfferColumnIds(columns);
    const current = getEditableOutcome(job, offerColumnIds);
    const prev = { columnId: job.columnId, outcome: current.outcome, closeReason: current.closeReason };
    const restore = (moved: boolean) => {
        const back = () => updateJob({ id: job._id, silent: true, outcome: prev.outcome, closeReason: prev.outcome === 'closed' ? prev.closeReason : null }, { onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['interviews'] }); } });
        if (moved) moveJob({ id: job._id, columnId: prev.columnId }, { onSuccess: back });
        else back();
    };
    const undoToast = (message: string, moved = false) => toast(message, { duration: 6000, action: { label: 'Undo', onClick: () => restore(moved) } });
    const apply = (outcome: OutcomeValue, closeReason?: string) => {
        updateJob({ id: job._id, silent: true, outcome, closeReason: outcome === 'closed' ? (closeReason || 'Other') : null }, {
            onSuccess: () => {
                void queryClient.invalidateQueries({ queryKey: ['interviews'] });
                undoToast(outcome === 'closed' ? `Closed — upcoming interviews were cancelled` : `Status updated`);
            },
        });
    };
    const closed = current.outcome === 'closed';
    return (<Section title="Stage">
      <StagePipeline columns={columns} currentId={job.columnId} dimmed={closed} onSelect={(columnId) => { if (columnId !== job.columnId || closed) moveJob({ id: job._id, columnId }); }} />
      <StatusMenu columns={columns} currentColumnId={job.columnId} outcome={current.outcome} closeReason={current.closeReason}
        onChoose={(c) => { if (c.kind === 'stage') moveJob({ id: job._id, columnId: c.columnId }, { onSuccess: () => undoToast('Stage updated', true) }); else if (c.kind === 'accepted') apply('accepted'); else apply('closed', c.reason); }} />
      {closed && <p className="text-xs text-slate-500 dark:text-slate-400">Pick any stage to reopen. Closing cancels upcoming interviews.</p>}
    </Section>);
}

function ActivityLog({ job }: { job: Job }) {
    const { addActivity, isAddingActivity, deleteActivity } = useJobs();
    const [type, setType] = useState('note');
    const [note, setNote] = useState('');
    const [next, setNext] = useState('');
    const entries = [...(job.activity ?? [])].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    const submit = () => {
        if (!note.trim()) return;
        addActivity({ id: job._id, type, note: note.trim(), nextActionDate: next || undefined }, {
            onSuccess: () => { setNote(''); setNext(''); },
        });
    };
    return (<Section title="Activity">
      <div className="space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/40">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[9rem_1fr]">
          <Select value={type} onChange={(e) => setType(e.target.value)} aria-label="Activity type">
            {Object.entries(ACTIVITY_LABELS).map(([v, l]) => (<option key={v} value={v}>{l}</option>))}
          </Select>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="What happened? e.g. Called recruiter, will revert Friday" rows={2} className="min-h-[44px]" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Next follow-up</span>
            <Input type="date" value={next} onChange={(e) => setNext(e.target.value)} className="h-9 w-40 text-sm" />
          </div>
          <Button type="button" size="sm" onClick={submit} disabled={!note.trim() || isAddingActivity}>Log activity</Button>
        </div>
      </div>
      {entries.length > 0 && (<ul className="space-y-2">
          {entries.map((a) => (<li key={a._id} className="flex items-start justify-between gap-3 rounded-lg px-1 py-1 text-sm">
              <div className="min-w-0">
                <p className="whitespace-pre-wrap break-words">{a.note}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{ACTIVITY_LABELS[a.type] ?? a.type} · {format(new Date(a.at), 'MMM d, h:mm a')}</p>
              </div>
              <button type="button" onClick={() => deleteActivity({ id: job._id, activityId: a._id })} className="shrink-0 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800" aria-label="Remove entry"><Trash2 className="h-3.5 w-3.5" /></button>
            </li>))}
        </ul>)}
    </Section>);
}

function JobDetailsDialog({ job: jobProp, open, onOpenChange, onEdit }: JobDetailsDialogProps) {
    const { jobs = [] } = useJobs();
    // Always show the freshest copy (activity changes update the cache while the dialog is open)
    const job = (jobProp && jobs.find((j) => j._id === jobProp._id)) || jobProp;
    const { columns = [] } = useColumns();
    const { data: interviews = [] } = useAllInterviews();
    const { resumes = [] } = useResumes();
    const [scheduleOpen, setScheduleOpen] = useState(false);
    const column = columns.find((c) => c._id === job?.columnId);
    const jobInterviews = useMemo(() => interviews
        .filter((i) => i.jobId === job?._id)
        .sort((a, b) => getInterviewDate(a).getTime() - getInterviewDate(b).getTime()), [interviews, job?._id]);
    if (!job) return null;
    const outcome = getJobOutcome(job, getOfferColumnIds(columns));

    const pay = (n?: number) => formatPay(n, job.currency, job.payPeriod);
    const comp = [
        ['CTC range', job.ctcMin || job.ctcMax ? `${pay(job.ctcMin)} – ${pay(job.ctcMax)}` : ''],
        ['Fixed', job.compensationFixed ? pay(job.compensationFixed) : ''],
        ['Variable', job.compensationVariables ? pay(job.compensationVariables) : ''],
        ['RSU', job.compensationRSU ? pay(job.compensationRSU) : ''],
        ['Your expected CTC', job.expectedCtc ? pay(job.expectedCtc) : ''],
        ['Offered CTC', job.offeredCtc ? `${pay(job.offeredCtc)}${job.expectedCtc ? ` (${job.offeredCtc >= job.expectedCtc ? '+' : ''}${Math.round(((job.offeredCtc - job.expectedCtc) / job.expectedCtc) * 100)}% vs expected)` : ''}` : ''],
        ['Est. monthly in-hand', job.offeredCtc && (job.currency ?? 'INR') === 'INR' && (job.payPeriod ?? 'yearly') === 'yearly' ? `≈ ₹${inHandForCtc(job.offeredCtc, job.offeredCompensationFixed, job.offeredCompensationVariables).toLocaleString('en-IN')} (rough, new tax regime)` : ''],
        ['Offer expires', job.offerDeadline ? `${format(new Date(job.offerDeadline), 'MMM d, yyyy')} · ${deadlineLabel(job.offerDeadline)}` : ''],
    ].filter(([, v]) => v);
    const contacts = (job.hrContacts ?? []).filter((c) => c.name || c.phone || c.email);
    const followUp = job.nextActionDate ? new Date(job.nextActionDate) : null;
    const followOverdue = followUp ? startOfDay(followUp) < startOfDay(new Date()) : false;
    const initial = (job.companyName.trim()[0] ?? '?').toUpperCase();
    const facts: [string, React.ReactNode][] = ([
        ['Applied', job.appliedDate ? format(new Date(job.appliedDate), 'MMM d, yyyy') : ''],
        ['Follow-up', followUp ? <span className={followOverdue ? 'text-red-600 dark:text-red-400' : ''}>{format(followUp, 'EEE, MMM d')}{followOverdue ? ' · overdue' : ''}</span> : ''],
        ['Source', job.jobSource ? getJobSourceLabel(job.jobSource, job.jobSourceOther) : ''],
        ['Location', job.location],
        ['Type', job.jobType ? job.jobType.replace('_', ' ') : ''],
        ['Apply by', job.deadline ? format(new Date(job.deadline), 'MMM d, yyyy') : ''],
    ] as [string, React.ReactNode][]).filter(([, v]) => v);

    return (<>
    <Dialog open={open} onOpenChange={onOpenChange} side="right">
      <DialogContent onClose={() => onOpenChange(false)}>
        <DialogHeader>
          <div className="flex items-start gap-3 pr-10">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-500/15 text-lg font-bold text-teal-700 dark:text-teal-300" aria-hidden>{initial}</span>
            <div className="min-w-0">
              <DialogTitle className="truncate">{job.companyName}</DialogTitle>
              <p className="truncate text-sm text-slate-500 dark:text-slate-400">{job.role}</p>
              <div className="flex flex-wrap items-center gap-1.5 pt-2">
                {column && <span className="rounded-md px-2 py-0.5 text-xs font-medium" style={chipColors(column.color || '#14b8a6')}>{column.title}</span>}
                {outcome.kind !== 'open' && <span className={cn('rounded-md px-2 py-0.5 text-xs font-medium', outcomeChipClass(outcome.kind))}>{outcome.label}</span>}
                {job.priority && <span className={cn('rounded-md px-2 py-0.5 text-xs font-medium capitalize', job.priority === 'high' ? 'bg-red-500/15 text-red-600 dark:text-red-300' : job.priority === 'medium' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'bg-slate-500/15 text-slate-600 dark:text-slate-300')}>{job.priority} priority</span>}
              </div>
            </div>
          </div>
        </DialogHeader>

        <div className="mt-6 flex-1 space-y-7">
          {facts.length > 0 && (<dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              {facts.map(([k, v]) => (<div key={k} className="min-w-0"><dt className="text-xs text-slate-500 dark:text-slate-400">{k}</dt><dd className="truncate text-sm font-medium">{v}</dd></div>))}
            </dl>)}

          <StatusControl job={job} columns={columns} />

          <Section title={`Interviews${jobInterviews.length ? ` · ${jobInterviews.length}` : ''}`}>
            {jobInterviews.length === 0 ? <p className="text-sm text-slate-500 dark:text-slate-400">No interviews scheduled yet.</p> : (<ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {jobInterviews.map((i) => (<li key={i._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{i.stage}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{format(getInterviewDate(i), 'EEE, MMM d')} · {formatInterviewTime(i)}{i.interviewers ? ` · ${i.interviewers}` : ''}{i.location ? ` · ${i.location}` : ''}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {i.meetingLink && i.status === 'pending' && <a href={/^https?:\/\//i.test(i.meetingLink) ? i.meetingLink : `https://${i.meetingLink}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1 rounded-md bg-teal-600 px-2.5 text-xs font-medium text-white hover:bg-teal-700"><Video className="h-3.5 w-3.5" />Join</a>}
                      <span className={cn('rounded-full px-2 py-0.5 text-xs capitalize', i.status === 'completed' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : i.status === 'cancelled' ? 'bg-slate-500/15 text-slate-600 dark:text-slate-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300')}>{i.status}</span>
                    </div>
                  </li>))}
              </ul>)}
            <Button type="button" variant="ghost" size="sm" className="-ml-2 h-9 gap-1.5" onClick={() => setScheduleOpen(true)}><Plus className="h-4 w-4" />Schedule interview</Button>
          </Section>

          {contacts.length > 0 && (<Section title="Recruiters">
              <ul className="space-y-2">
                {contacts.map((c, idx) => (<li key={idx} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    {c.name && <span className="inline-flex items-center gap-1.5 font-medium"><User className="h-3.5 w-3.5 text-slate-400" />{c.name}</span>}
                    {c.phone && <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 text-teal-700 hover:underline dark:text-teal-300"><Phone className="h-3.5 w-3.5" />{c.phone}</a>}
                    {c.email && <a href={gmailComposeHref(c.email) ?? `mailto:${c.email}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-teal-700 hover:underline dark:text-teal-300"><Mail className="h-3.5 w-3.5" />{c.email}</a>}
                  </li>))}
              </ul>
            </Section>)}

          {comp.length > 0 && (<Section title="Compensation">
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {comp.map(([k, v]) => (<div key={k} className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/40"><dt className="text-xs text-slate-500 dark:text-slate-400">{k}</dt><dd className="text-sm font-semibold">{v}</dd></div>))}
              </dl>
            </Section>)}

          {job.resumeVersion && (<Section title="Resume">
              <span className="inline-flex items-center gap-1.5 text-sm"><FileText className="h-4 w-4 text-slate-400" />{resumes.find((r) => r._id === job.resumeVersion)?.name ?? 'Resume'}</span>
            </Section>)}

          {job.notesMarkdown && (<Section title="Notes">
              <div className="prose prose-sm max-w-none dark:prose-invert text-sm"><ReactMarkdown>{job.notesMarkdown}</ReactMarkdown></div>
            </Section>)}

          <ActivityLog job={job} />

          {(job.stageHistory?.length ?? 0) > 1 && <Section title="Progress"><StageTimeline job={job} /></Section>}
        </div>

        <DialogFooter className="flex items-center justify-end gap-2">
          {job.jobUrl && <a href={job.jobUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-4 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"><ExternalLink className="h-4 w-4" />Job posting</a>}
          <Button onClick={() => onEdit(job)}><Pencil className="mr-2 h-4 w-4" />Edit</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <InterviewFormDialog open={scheduleOpen} onOpenChange={setScheduleOpen} interview={null} defaultJobId={job._id} defaultDate={new Date()} onSuccess={() => setScheduleOpen(false)} />
    </>);
}

export default memo(JobDetailsDialog);
