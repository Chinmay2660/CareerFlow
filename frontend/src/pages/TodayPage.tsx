import { memo, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { addDays, differenceInCalendarDays, format, isThisMonth, isToday, startOfDay } from 'date-fns';
import { ArrowRight, ArrowUpRight, Bell, Briefcase, Gift, CalendarPlus, CalendarClock, Clock, Hourglass, UserRound } from 'lucide-react';
import { useJobs } from '../hooks/useJobs';
import { useColumns } from '../hooks/useColumns';
import { useAllInterviews } from '../hooks/useAllInterviews';
import { useHrContacts } from '../hooks/useHrContacts';
import { useContactFollowUp } from '../hooks/useContactFollowUp';
import JobStageChartsLazy from '../components/JobStageChartsLazy';
import { DashCard, TONES, type Tone } from '../components/DashCard';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui/button';
import JobDetailsDialog from '../components/JobDetailsDialog';
import { getJobsDueForFollowUp, getOfferColumnIds } from '../lib/jobFilters';
import { formatInterviewTime, getInterviewDate, isInterviewPast } from '../lib/interviewUtils';
import { getJobOutcome } from '../lib/jobOutcome';
import { Job } from '../types';
import { cn } from '@/lib/utils';

const STALE_DAYS = 7;

function lastActivity(job: Job): Date {
    const history = job.stageHistory ?? [];
    const dates = [job.updatedAt, ...history.map((h) => h.enteredDate)].filter(Boolean).map((d) => new Date(d).getTime());
    return new Date(Math.max(...dates, new Date(job.createdAt).getTime()));
}

function Stat({ label, value, hint, icon, tone, to }: { label: string; value: number; hint?: string; icon: React.ReactNode; tone: Tone; to: string }) {
    return (<Link to={to} className="group col-span-6 flex items-center gap-4 rounded-2xl border border-slate-200/70 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-800/70 dark:bg-slate-900 dark:hover:border-slate-600 xl:col-span-3">
      <span className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl', TONES[tone])}>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-3xl font-bold leading-none tabular-nums text-slate-900 dark:text-white">{value}</p>
        <p className="mt-1.5 truncate text-sm text-slate-600 dark:text-slate-300">{label}</p>
        {hint && <p className="truncate text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
      </div>
      <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-slate-700 dark:group-hover:text-slate-200" aria-hidden />
    </Link>);
}

function Panel({ span, title, description, icon, count, tone, accent, to, empty, children }: { span: string; title: string; description: string; icon: React.ReactNode; count: number; tone?: 'danger'; accent: Tone; to?: string; empty: string; children: React.ReactNode }) {
    return (<DashCard span={span} title={title} description={description} icon={icon} tone={accent} badge={count} badgeDanger={tone === 'danger'} to={count > 0 ? to : undefined}>
      {count === 0
        ? <div className="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center"><span className={cn('flex h-10 w-10 items-center justify-center rounded-full opacity-70', TONES[accent])}>{icon}</span><p className="text-sm text-slate-600 dark:text-slate-300">{empty}</p></div>
        : <ul className="-mx-2 divide-y divide-slate-100 dark:divide-slate-800">{children}</ul>}
    </DashCard>);
}

function Row({ title, subtitle, right, rightTone, onClick, actions }: { title: string; subtitle: string; right: string; rightTone?: 'danger' | 'accent'; onClick: () => void; actions?: React.ReactNode }) {
    const initial = (title.trim()[0] ?? '?').toUpperCase();
    return (<li className="flex items-center gap-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60">
      <button type="button" onClick={onClick} className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 px-2 py-2 text-left">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300" aria-hidden>{initial}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-slate-900 dark:text-white">{title}</span>
          <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{subtitle}</span>
        </span>
        <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-medium', rightTone === 'danger' ? 'bg-red-500/10 text-red-600 dark:text-red-400' : rightTone === 'accent' ? 'bg-teal-500/10 text-teal-700 dark:text-teal-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>{right}</span>
      </button>
      {actions}
    </li>);
}

function SnoozeButtons({ job }: { job: Job }) {
    const { updateJob } = useJobs();
    const snooze = (days: number) => updateJob({ id: job._id, nextActionDate: format(addDays(new Date(), days), 'yyyy-MM-dd') });
    return (<div className="flex shrink-0 gap-1" role="group" aria-label={`Snooze follow-up for ${job.companyName}`}>
      {([[1, '+1d'], [3, '+3d'], [7, '+1w']] as const).map(([d, l]) => (<button key={l} type="button" onClick={() => snooze(d)} title={`Remind me in ${l.slice(1)}`} className="min-h-[32px] rounded-md border border-slate-200 px-2 text-xs text-slate-600 hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">{l}</button>))}
    </div>);
}

function ContactSnooze({ id, name }: { id: string; name: string }) {
    const { setFollowUp } = useContactFollowUp();
    return (<div className="flex shrink-0 gap-1" role="group" aria-label={`Snooze follow-up for ${name}`}>
      {([[1, '+1d'], [3, '+3d'], [7, '+1w']] as const).map(([d, l]) => (<button key={l} type="button" onClick={() => setFollowUp({ id, nextFollowUpAt: format(addDays(new Date(), d), 'yyyy-MM-dd') })} title={`Remind me in ${l.slice(1)}`} className="min-h-[32px] rounded-md border border-slate-200 px-2 text-xs text-slate-600 hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">{l}</button>))}
    </div>);
}

function TodayPage() {
    const { jobs = [], isLoading } = useJobs();
    const { columns = [] } = useColumns();
    const { data: interviews = [] } = useAllInterviews();
    const { hrContacts = [] } = useHrContacts();
    const navigate = useNavigate();
    const [detailsJob, setDetailsJob] = useState<Job | null>(null);

    const data = useMemo(() => {
        const byId = new Map(jobs.map((j) => [j._id, j]));
        const offerIds = getOfferColumnIds(columns);
        const active = jobs.filter((j) => getJobOutcome(j, offerIds).kind !== 'closed');
        const upcoming = interviews
            .filter((i) => i.status === 'pending' && !isInterviewPast(i) && differenceInCalendarDays(getInterviewDate(i), new Date()) <= 7 && byId.has(i.jobId))
            .sort((a, b) => getInterviewDate(a).getTime() - getInterviewDate(b).getTime());
        const needsResult = interviews.filter((i) => i.status === 'pending' && isInterviewPast(i) && byId.has(i.jobId));
        const followUps = getJobsDueForFollowUp(jobs).filter((j) => getJobOutcome(j, offerIds).kind !== 'closed');
        const withInterview = new Set(interviews.filter((i) => i.status === 'pending' && !isInterviewPast(i)).map((i) => i.jobId));
        const followUpIds = new Set(followUps.map((j) => j._id));
        const waiting = active
            .filter((j) => !offerIds.includes(j.columnId) && !withInterview.has(j._id) && !followUpIds.has(j._id))
            .map((j) => ({ job: j, days: differenceInCalendarDays(new Date(), lastActivity(j)) }))
            .filter((x) => x.days >= STALE_DAYS)
            .sort((a, b) => b.days - a.days);
        return {
            byId,
            active,
            upcoming,
            needsResult,
            followUps,
            waiting,
            offers: jobs.filter((j) => offerIds.includes(j.columnId)).length,
            thisMonth: jobs.filter((j) => j.appliedDate && isThisMonth(new Date(j.appliedDate))).length,
        };
    }, [jobs, columns, interviews]);

    const open = (jobId: string) => { const j = data.byId.get(jobId); if (j) setDetailsJob(j); };
    const contactsDue = useMemo(() => hrContacts
        .filter((c) => c.nextFollowUpAt && startOfDay(new Date(c.nextFollowUpAt)) <= startOfDay(new Date()))
        .sort((a, b) => new Date(a.nextFollowUpAt!).getTime() - new Date(b.nextFollowUpAt!).getTime()), [hrContacts]);
    const attention = data.followUps.length + data.needsResult.length + contactsDue.length;

    return (<div className="space-y-6">
      <PageHeader title="Dashboard" description={`${format(new Date(), 'EEEE, MMMM d')} · follow-ups, interviews and pipeline insights`} actions={(
          <Link to="/dashboard/board"><Button variant="outline" className="w-full sm:w-auto">Open board<ArrowRight className="ml-2 h-4 w-4" /></Button></Link>
        )} />

      {!isLoading && jobs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Add your first job application</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">Start with a company and role. Your follow-ups and interviews will show up here.</p>
          <Button onClick={() => navigate('/dashboard/jobs/new')} className="mt-5">Add your first job</Button>
        </div>
      ) : (<>
        <div className="grid grid-cols-12 gap-4">
          <Stat label="Active applications" value={data.active.length} icon={<Briefcase className="h-5 w-5" />} tone="teal" to="/dashboard/board" />
          <Stat label="Need attention" value={attention} hint="follow-ups + results due" icon={<Bell className="h-5 w-5" />} tone="amber" to="/dashboard/board?filter=followup" />
          <Stat label="Offers" value={data.offers} icon={<Gift className="h-5 w-5" />} tone="emerald" to="/dashboard/board?filter=offer" />
          <Stat label="Applied this month" value={data.thisMonth} icon={<CalendarPlus className="h-5 w-5" />} tone="violet" to="/dashboard/board" />
          <Panel span="lg:col-span-6" title="Follow-ups due" description="Applications to chase" accent="rose" to="/dashboard/board?filter=followup" icon={<Bell className="h-4 w-4" />} count={data.followUps.length} tone="danger" empty="Nothing due. Nice.">
            {data.followUps.slice(0, 6).map((j) => {
              const d = new Date(j.nextActionDate!);
              const overdue = startOfDay(d) < startOfDay(new Date()) && !isToday(d);
              return <Row key={j._id} title={j.companyName} subtitle={j.role} right={overdue ? `${differenceInCalendarDays(new Date(), d)}d overdue` : 'Today'} rightTone={overdue ? 'danger' : 'accent'} onClick={() => setDetailsJob(j)} actions={<SnoozeButtons job={j} />} />;
            })}
          </Panel>

          <Panel span="lg:col-span-6" title="Interviews this week" description="Next 7 days" accent="sky" to="/dashboard/interviews" icon={<CalendarClock className="h-4 w-4" />} count={data.upcoming.length} empty="No interviews in the next 7 days.">
            {data.upcoming.slice(0, 6).map((i) => (
              <Row key={i._id} title={`${data.byId.get(i.jobId)?.companyName} · ${i.stage}`} subtitle={formatInterviewTime(i)} right={isToday(getInterviewDate(i)) ? 'Today' : format(getInterviewDate(i), 'EEE, MMM d')} rightTone="accent" onClick={() => open(i.jobId)} />
            ))}
          </Panel>

          <Panel span="lg:col-span-6 xl:col-span-4" title="Interview results to record" description="Past interviews" accent="orange" to="/dashboard/interviews" icon={<Clock className="h-4 w-4" />} count={data.needsResult.length} tone="danger" empty="Every past interview has a result.">
            {data.needsResult.slice(0, 6).map((i) => (
              <Row key={i._id} title={`${data.byId.get(i.jobId)?.companyName} · ${i.stage}`} subtitle="Tap to record the result" right={format(getInterviewDate(i), 'MMM d')} rightTone="danger" onClick={() => navigate('/dashboard/interviews')} />
            ))}
          </Panel>

          <Panel span="lg:col-span-6 xl:col-span-4" title="Contacts to follow up" description="Recruiters" accent="violet" to="/dashboard/hr-contacts" icon={<UserRound className="h-4 w-4" />} count={contactsDue.length} tone="danger" empty="No recruiter follow-ups due.">
            {contactsDue.slice(0, 6).map((c) => {
              const d = new Date(c.nextFollowUpAt!);
              const overdue = !isToday(d);
              return <Row key={c._id} title={c.hrName || c.companyName || 'Contact'} subtitle={c.companyName || ''} right={overdue ? `${differenceInCalendarDays(new Date(), d)}d overdue` : 'Today'} rightTone={overdue ? 'danger' : 'accent'} onClick={() => navigate(`/dashboard/hr-contacts?contact=${c._id}`)} actions={<ContactSnooze id={c._id} name={c.hrName || c.companyName || 'contact'} />} />;
            })}
          </Panel>

          <Panel span="lg:col-span-6 xl:col-span-4" title="Waiting to hear back" description="Quiet applications" accent="slate" to="/dashboard/board" icon={<Hourglass className="h-4 w-4" />} count={data.waiting.length} empty={`No application has been quiet for ${STALE_DAYS}+ days.`}>
            {data.waiting.slice(0, 6).map(({ job, days }) => (
              <Row key={job._id} title={job.companyName} subtitle={job.role} right={`${days}d quiet`} onClick={() => setDetailsJob(job)} />
            ))}
          </Panel>
          <JobStageChartsLazy />
        </div>
      </>)}

      <JobDetailsDialog job={detailsJob} open={!!detailsJob} onOpenChange={(o) => { if (!o) setDetailsJob(null); }} onEdit={(j) => { setDetailsJob(null); navigate(`/dashboard/jobs/${j._id}/edit`); }} />
    </div>);
}

export default memo(TodayPage);
