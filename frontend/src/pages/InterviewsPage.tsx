import { lazy, Suspense, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useJobs } from '../hooks/useJobs';
import { useAllInterviews } from '../hooks/useAllInterviews';
import { HrContactBrief, InterviewRound, Job } from '../types';
import { formatHrContactCompanyDisplay } from '../lib/hrContactDisplay';
import { getInterviewDate, isInterviewPast, isInterviewOverdue, formatInterviewTime } from '../lib/interviewUtils';
import InterviewFormDialog from '../components/InterviewFormDialog';
import RescheduleDialog from '../components/RescheduleDialog';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { differenceInCalendarDays, format } from 'date-fns';
import { AlertCircle, Bell, MessageSquareQuote, Video, MapPin, Users, CalendarDays, Plus, Calendar, List, Clock, Pencil, CalendarClock, User, Download, Check } from 'lucide-react';
import { useInterviews } from '../hooks/useInterviews';
import { useReminderPermission } from '../hooks/useInterviewReminders';
import QuestionsBank from '../components/QuestionsBank';
import NextStepDialog from '../components/NextStepDialog';
import { cn } from '@/lib/utils';
import { downloadIcalFeed } from '../lib/icalExport';

function getInterviewHrBrief(interview: InterviewRound): HrContactBrief | null {
    const h = interview.hrContactId;
    if (!h || typeof h === 'string') {
        return null;
    }
    if (typeof h === 'object' && h !== null && 'hrName' in h) {
        return h as HrContactBrief;
    }
    return null;
}

const CalendarPage = lazy(() => import('./CalendarPage'));

type StatusFilter = 'all' | 'upcoming' | 'completed' | 'cancelled' | 'overdue';

type Group = { key: string; title: string; tone: 'danger' | 'accent' | 'neutral'; items: InterviewRound[] };

function groupInterviews(interviews: InterviewRound[]): Group[] {
    const byKey: Record<string, Group> = {};
    const add = (key: string, title: string, tone: Group['tone'], i: InterviewRound) => {
        (byKey[key] ??= { key, title, tone, items: [] }).items.push(i);
    };
    for (const i of interviews) {
        const d = getInterviewDate(i);
        const diff = differenceInCalendarDays(d, new Date());
        if (i.status === 'completed') add('completed', 'Completed', 'neutral', i);
        else if (i.status === 'cancelled') add('cancelled', 'Cancelled', 'neutral', i);
        else if (diff < 0) add('overdue', 'Needs action — date has passed', 'danger', i);
        else if (diff === 0) add('today', 'Today', 'accent', i);
        else if (diff === 1) add('tomorrow', 'Tomorrow', 'accent', i);
        else if (diff <= 7) add('week', 'This week', 'neutral', i);
        else add('later', 'Later', 'neutral', i);
    }
    const order = ['overdue', 'today', 'tomorrow', 'week', 'later', 'completed', 'cancelled'];
    return order.filter((k) => byKey[k]).map((k) => {
        const g = byKey[k];
        g.items.sort((a, b) => (k === 'completed' || k === 'cancelled' || k === 'overdue' ? getInterviewDate(b).getTime() - getInterviewDate(a).getTime() : getInterviewDate(a).getTime() - getInterviewDate(b).getTime()));
        return g;
    });
}


export default function InterviewsPage() {
    const { jobs = [] } = useJobs();
    const { data: allInterviews = [], isLoading } = useAllInterviews();
    const { updateInterview } = useInterviews();
    const reminders = useReminderPermission();
    const [selectedInterview, setSelectedInterview] = useState<InterviewRound | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isRescheduleOpen, setIsRescheduleOpen] = useState(false);
    const [bankOpen, setBankOpen] = useState(false);
    const [nextStepFor, setNextStepFor] = useState<InterviewRound | null>(null);
    const [scheduleJobId, setScheduleJobId] = useState<string | undefined>(undefined);
    const [chosenFilter, setChosenFilter] = useState<StatusFilter | null>(null);
    const [params, setParams] = useSearchParams();
    // the calendar is the default view
    const view: 'list' | 'calendar' = params.get('view') === 'list' ? 'list' : 'calendar';
    const setView = (v: 'list' | 'calendar') => setParams(v === 'list' ? { view: 'list' } : {}, { replace: true });

    const getJob = (jobId: string): Job | undefined => jobs.find((j) => j._id === jobId);

    const statusCounts = useMemo(() => {
        const counts = { all: 0, upcoming: 0, overdue: 0, completed: 0, cancelled: 0 };
        allInterviews.forEach((interview) => {
            counts.all++;
            const past = isInterviewPast(interview);
            if (interview.status === 'completed') counts.completed++;
            else if (interview.status === 'cancelled') counts.cancelled++;
            else if (past && interview.status === 'pending') counts.overdue++;
            else if (!past) counts.upcoming++;
        });
        return counts;
    }, [allInterviews]);

    // Default to what needs attention first, then what's coming up.
    const statusFilter: StatusFilter = chosenFilter ?? (statusCounts.overdue > 0 ? 'overdue' : statusCounts.upcoming > 0 ? 'upcoming' : 'all');

    const filteredInterviews = useMemo(() => allInterviews.filter((interview) => {
        const past = isInterviewPast(interview);
        switch (statusFilter) {
            case 'upcoming': return !past && interview.status === 'pending';
            case 'overdue': return isInterviewOverdue(interview);
            case 'completed': return interview.status === 'completed';
            case 'cancelled': return interview.status === 'cancelled';
            default: return true;
        }
    }), [allInterviews, statusFilter]);

    const summary = useMemo(() => {
        const pending = allInterviews.filter((i) => i.status === 'pending' && !isInterviewPast(i));
        const diff = (i: InterviewRound) => differenceInCalendarDays(getInterviewDate(i), new Date());
        return { today: pending.filter((i) => diff(i) === 0).length, week: pending.filter((i) => diff(i) >= 0 && diff(i) <= 7).length };
    }, [allInterviews]);
    const groups = useMemo(() => groupInterviews(filteredInterviews), [filteredInterviews]);

    const openReschedule = (interview: InterviewRound) => {
        setSelectedInterview(interview);
        setIsRescheduleOpen(true);
    };
    const openEdit = (interview: InterviewRound | null) => {
        setScheduleJobId(undefined);
        setSelectedInterview(interview);
        setIsFormOpen(true);
    };

    const tabs: { key: StatusFilter; label: string; count: number; alert?: boolean }[] = [
        { key: 'overdue', label: 'Needs action', count: statusCounts.overdue, alert: true },
        { key: 'upcoming', label: 'Upcoming', count: statusCounts.upcoming },
        { key: 'completed', label: 'Completed', count: statusCounts.completed },
        { key: 'cancelled', label: 'Cancelled', count: statusCounts.cancelled },
        { key: 'all', label: 'All', count: statusCounts.all },
    ];

    return (
        <div className="space-y-6">
            <PageHeader
                title="Interviews"
                description="What's coming up and what needs your attention"
                actions={(
                    <>
                    {reminders.supported && reminders.permission === 'default' && (
                        <Button variant="outline" onClick={() => void reminders.enable()} className="w-full sm:w-auto">
                            <Bell className="w-4 h-4 mr-2" />
                            Enable reminders
                        </Button>
                    )}
                    <Button variant="outline" onClick={() => setBankOpen(true)} className="w-full sm:w-auto">
                        <MessageSquareQuote className="w-4 h-4 mr-2" />
                        Questions
                    </Button>
                    <Button variant="outline" onClick={() => downloadIcalFeed(allInterviews, jobs)} className="w-full sm:w-auto">
                        <Download className="w-4 h-4 mr-2" />
                        Export iCal
                    </Button>
                    <Button onClick={() => openEdit(null)} className="w-full sm:w-auto bg-teal-600 hover:bg-teal-700 text-white">
                        <Plus className="w-4 h-4 mr-2" />
                        Add Interview
                    </Button>
                    </>
                )}
            />

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {([
                    ['Today', summary.today, CalendarDays, 'bg-teal-500/15 text-teal-600 dark:text-teal-300', 'upcoming'],
                    ['Next 7 days', summary.week, CalendarClock, 'bg-sky-500/15 text-sky-600 dark:text-sky-300', 'upcoming'],
                    ['Needs action', statusCounts.overdue, AlertCircle, 'bg-red-500/15 text-red-600 dark:text-red-300', 'overdue'],
                    ['Completed', statusCounts.completed, Check, 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300', 'completed'],
                ] as const).map(([label, n, Icon, chip, filter]) => (
                    <button key={label} type="button" onClick={() => { setChosenFilter(filter); setView('list'); }}
                        className="flex items-center gap-4 rounded-2xl border border-slate-200/70 bg-white p-4 text-left transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md dark:border-slate-800/70 dark:bg-slate-900 dark:hover:border-slate-600">
                        <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', chip)}><Icon className="h-5 w-5" /></span>
                        <span><span className="block text-2xl font-bold leading-none tabular-nums text-slate-900 dark:text-white">{n}</span><span className="mt-1 block text-sm text-slate-600 dark:text-slate-300">{label}</span></span>
                    </button>
                ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700" role="group" aria-label="View">
                    {([['calendar', 'Calendar', Calendar], ['list', 'List', List]] as const).map(([key, label, Icon]) => (
                        <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}
                            className={cn('inline-flex min-h-[36px] items-center gap-2 rounded-md px-3 text-sm font-medium transition-colors', view === key ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800')}>
                            <Icon className="h-4 w-4" />{label}
                        </button>
                    ))}
                </div>
                {view === 'list' && (
                    <div className="-mx-1 flex max-w-full gap-1.5 overflow-x-auto px-1 pb-0.5" role="tablist" aria-label="Interview status">
                        {tabs.map((tab) => {
                            const active = statusFilter === tab.key;
                            return (
                                <button key={tab.key} type="button" role="tab" aria-selected={active} onClick={() => setChosenFilter(tab.key)}
                                    className={cn('inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors',
                                        active ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800')}>
                                    {tab.label}
                                    <span className={cn('rounded-full px-1.5 py-0.5 text-xs tabular-nums', active ? 'bg-white/20 text-white' : tab.alert && tab.count > 0 ? 'bg-red-500/15 text-red-600 dark:text-red-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>{tab.count}</span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {view === 'calendar' ? (
                <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl border border-slate-200/70 bg-white dark:border-slate-800/70 dark:bg-slate-900" />}>
                    <CalendarPage />
                </Suspense>
            ) : isLoading ? (
                <div className="space-y-3">{[...Array(4)].map((_, i) => (<div key={i} className="h-24 animate-pulse rounded-2xl border border-slate-200/70 bg-white dark:border-slate-800/70 dark:bg-slate-900" />))}</div>
            ) : groups.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800"><Calendar className="h-6 w-6" /></span>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{statusFilter === 'overdue' ? 'Nothing needs action' : 'No interviews here'}</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{statusFilter === 'overdue' ? 'Every past interview has a result.' : 'Schedule an interview to see it here.'}</p>
                    <Button onClick={() => openEdit(null)} variant="outline"><Plus className="mr-2 h-4 w-4" />Add Interview</Button>
                </div>
            ) : (
                <div className="space-y-5">
                    {groups.map((group) => (
                        <section key={group.key} aria-label={group.title} className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white dark:border-slate-800/70 dark:bg-slate-900">
                            <h2 className="flex items-center justify-between border-b border-slate-100 px-5 py-3 text-sm font-semibold dark:border-slate-800">
                                <span className={cn('flex items-center gap-2', group.tone === 'danger' ? 'text-red-600 dark:text-red-400' : group.tone === 'accent' ? 'text-teal-700 dark:text-teal-300' : 'text-slate-900 dark:text-white')}>
                                    <span className={cn('h-2 w-2 rounded-full', group.tone === 'danger' ? 'bg-red-500' : group.tone === 'accent' ? 'bg-teal-500' : 'bg-slate-400')} />{group.title}
                                </span>
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">{group.items.length}</span>
                            </h2>
                            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                                {group.items.map((interview) => {
                                    const job = getJob(interview.jobId);
                                    const hr = getInterviewHrBrief(interview);
                                    const hrCompany = hr ? formatHrContactCompanyDisplay(hr) : '—';
                                    const date = getInterviewDate(interview);
                                    const overdue = isInterviewOverdue(interview);
                                    return (
                                        <li key={interview._id} className="group flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                            <div className={cn('flex w-16 shrink-0 flex-col items-center rounded-xl py-2', overdue ? 'bg-red-500/10 text-red-600 dark:text-red-300' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200')}>
                                                <span className="text-[11px] font-semibold uppercase tracking-wide opacity-80">{format(date, 'MMM')}</span>
                                                <span className="text-xl font-bold leading-none">{format(date, 'd')}</span>
                                                <span className="mt-0.5 text-[11px] opacity-80">{format(date, 'EEE')}</span>
                                            </div>
                                            <button type="button" onClick={() => openEdit(interview)} className="min-w-0 flex-1 basis-60 text-left">
                                                <span className="flex flex-wrap items-center gap-2">
                                                    <span className="truncate text-base font-semibold text-slate-900 dark:text-white">{job?.companyName || 'Unknown company'}</span>
                                                    <span className="rounded-full bg-teal-500/10 px-2 py-0.5 text-xs font-medium text-teal-700 dark:text-teal-300">{interview.stage}</span>
                                                    {interview.status !== 'pending' && (<span className={cn('rounded-full px-2 py-0.5 text-xs font-medium capitalize', interview.status === 'completed' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>{interview.status}</span>)}
                                                </span>
                                                {job?.role && <span className="block truncate text-sm text-slate-500 dark:text-slate-400">{job.role}</span>}
                                                <span className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                                                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white"><Clock className="h-4 w-4 text-slate-400" aria-hidden />{formatInterviewTime(interview)}</span>
                                                    {interview.location && <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden /><span className="truncate">{interview.location}</span></span>}
                                                    {interview.interviewers && <span className="inline-flex min-w-0 items-center gap-1.5"><Users className="h-4 w-4 shrink-0 text-slate-400" aria-hidden /><span className="truncate">{interview.interviewers}</span></span>}
                                                    {hr && <span className="inline-flex min-w-0 items-center gap-1.5"><User className="h-4 w-4 shrink-0 text-slate-400" aria-hidden /><span className="truncate">{hr.hrName?.trim() || '—'}{hrCompany !== '—' ? ` · ${hrCompany}` : ''}</span></span>}
                                                    {interview.prepChecklist && interview.prepChecklist.length > 0 && (() => {
                                                        const done = interview.prepChecklist.filter((p) => p.done).length; const total = interview.prepChecklist.length;
                                                        return (<span className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"><span className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><span className="block h-full rounded-full bg-teal-500" style={{ width: `${(done / total) * 100}%` }} /></span>Prep {done}/{total}</span>);
                                                    })()}
                                                </span>
                                                {interview.notesMarkdown && <span className="mt-2 line-clamp-1 block text-sm text-slate-500 dark:text-slate-400">{interview.notesMarkdown}</span>}
                                            </button>
                                            <div className="flex shrink-0 items-center gap-1.5">
                                                {interview.meetingLink && interview.status === 'pending' && <a href={/^https?:\/\//i.test(interview.meetingLink) ? interview.meetingLink : `https://${interview.meetingLink}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-600 px-3 text-sm font-medium text-white hover:bg-teal-700"><Video className="h-4 w-4" />Join</a>}
                                                {interview.status === 'pending' && (<>
                                                    <Button variant="outline" size="sm" className="h-9 gap-1.5 px-3" onClick={() => updateInterview({ id: interview._id, status: 'completed' }, { onSuccess: () => setNextStepFor(interview) })}><Check className="h-4 w-4" />Done</Button>
                                                    <Button variant="ghost" size="sm" className="h-9 w-9 p-0" onClick={() => openReschedule(interview)} aria-label="Reschedule"><CalendarClock className="h-4 w-4" /></Button>
                                                </>)}
                                                <Button variant="ghost" size="sm" className="h-9 w-9 p-0" onClick={() => openEdit(interview)} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    ))}
                </div>
            )}

            <QuestionsBank open={bankOpen} onOpenChange={setBankOpen} interviews={allInterviews} jobs={jobs} />
            <NextStepDialog interview={nextStepFor} job={nextStepFor ? getJob(nextStepFor.jobId) : undefined} onClose={() => setNextStepFor(null)} onSchedule={(jobId) => { setNextStepFor(null); setSelectedInterview(null); setScheduleJobId(jobId); setIsFormOpen(true); }} />
            <InterviewFormDialog open={isFormOpen} onOpenChange={setIsFormOpen} interview={selectedInterview} defaultJobId={scheduleJobId} defaultDate={new Date()} onSuccess={() => setSelectedInterview(null)} />
            <RescheduleDialog open={isRescheduleOpen} onOpenChange={setIsRescheduleOpen} interview={selectedInterview} job={selectedInterview ? getJob(selectedInterview.jobId) : null} onSuccess={() => setSelectedInterview(null)} />
        </div>
    );
}
