import { useMemo, useState } from 'react';
import { addDays, addMinutes, addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, isToday, startOfMonth, startOfWeek, subDays, subMonths, subWeeks } from 'date-fns';
import { Check, MapPin, Users, Video, CalendarClock, ChevronLeft, ChevronRight, Clock, Pencil, Plus } from 'lucide-react';
import { useJobs } from '../hooks/useJobs';
import { useAllInterviews } from '../hooks/useAllInterviews';
import { useInterviews } from '../hooks/useInterviews';
import { InterviewRound } from '../types';
import InterviewFormDialog from '../components/InterviewFormDialog';
import RescheduleDialog from '../components/RescheduleDialog';
import { Button } from '../components/ui/button';
import { Skeleton } from '../components/ui/skeleton';
import { mapInterviewsToCalendarEvents, formatInterviewTime, isInterviewOverdue, type CalendarEvent } from '../lib/interviewUtils';
import { cn } from '@/lib/utils';

type Mode = 'month' | 'week' | 'day';
const HOUR_PX = 56;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEK = { weekStartsOn: 1 as const };

function tone(e: CalendarEvent) {
    if (e.isCancelled) return { pill: 'bg-slate-100 text-slate-500 line-through dark:bg-slate-800 dark:text-slate-400', dot: 'bg-slate-400', label: 'Cancelled' };
    if (e.isCompleted) return { pill: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300', dot: 'bg-emerald-500', label: 'Completed' };
    if (isInterviewOverdue(e.resource)) return { pill: 'bg-red-500/15 text-red-700 dark:text-red-300', dot: 'bg-red-500', label: 'Needs action' };
    return { pill: 'bg-teal-500/15 text-teal-800 dark:text-teal-300', dot: 'bg-teal-500', label: 'Upcoming' };
}

/** Hour-by-hour columns (one per day) with each interview placed at its real start and end time. */
function TimeGrid({ days, eventsOn, selected, onSelect, onAdd, onEdit }: {
    days: Date[]; eventsOn: (d: Date) => CalendarEvent[]; selected: Date; onSelect: (d: Date) => void; onAdd: (d: Date) => void; onEdit: (i: InterviewRound) => void;
}) {
    const all = days.flatMap(eventsOn);
    const minutes = (d: Date) => d.getHours() * 60 + d.getMinutes();
    const first = all.length ? Math.min(8, Math.floor(Math.min(...all.map((e) => minutes(e.start))) / 60)) : 8;
    const last = all.length ? Math.max(19, Math.ceil(Math.max(...all.map((e) => minutes(e.end > e.start ? e.end : addMinutes(e.start, 60)))) / 60)) : 19;
    const hours = Array.from({ length: Math.min(24, last) - first + 1 }, (_, i) => first + i);
    const now = new Date();
    const nowTop = ((minutes(now) - first * 60) / 60) * HOUR_PX;
    const cols = days.length;
    return (<div className="overflow-x-auto"><div className="min-w-[520px]">
      <div className="grid border-b border-slate-100 dark:border-slate-800" style={{ gridTemplateColumns: `56px repeat(${cols}, minmax(0, 1fr))` }}>
        <div />
        {days.map((d) => (<button key={d.toISOString()} type="button" onClick={() => onSelect(d)} className={cn('py-2 text-center hover:bg-slate-50 dark:hover:bg-slate-800/50', isSameDay(d, selected) && 'bg-teal-50/70 dark:bg-teal-950/20')}>
          <span className="block text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{format(d, 'EEE')}</span>
          <span className={cn('mx-auto mt-0.5 flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold', isToday(d) ? 'bg-teal-600 text-white' : 'text-slate-800 dark:text-slate-100')}>{format(d, 'd')}</span>
          <span className="block text-[11px] text-slate-500 dark:text-slate-400">{eventsOn(d).length} {eventsOn(d).length === 1 ? 'slot' : 'slots'}</span>
        </button>))}
      </div>
      <div className="relative grid" style={{ gridTemplateColumns: `56px repeat(${cols}, minmax(0, 1fr))`, height: hours.length * HOUR_PX }}>
        <div>{hours.map((h) => <div key={h} style={{ height: HOUR_PX }} className="pr-2 pt-0 text-right text-[11px] text-slate-400 -translate-y-2">{h === first ? '' : format(new Date(2000, 0, 1, h), 'h a')}</div>)}</div>
        {days.map((d) => {
          const list = eventsOn(d);
          // side-by-side lanes for overlapping interviews
          const lanes: number[] = []; const laneOf = new Map<string, number>();
          list.forEach((e) => { let l = 0; while (lanes[l] && lanes[l] > e.start.getTime()) l++; lanes[l] = (e.end > e.start ? e.end : addMinutes(e.start, 60)).getTime(); laneOf.set(e.id, l); });
          const laneCount = Math.max(1, lanes.length);
          return (<div key={d.toISOString()} className={cn('relative border-l border-slate-100 dark:border-slate-800', isSameDay(d, selected) && 'bg-teal-50/40 dark:bg-teal-950/10')}>
            {hours.map((h) => (<button key={h} type="button" aria-label={`Add interview ${format(d, 'MMM d')} at ${format(new Date(2000, 0, 1, h), 'h a')}`} onClick={() => { const at = new Date(d); at.setHours(h, 0, 0, 0); onSelect(d); onAdd(at); }}
              style={{ height: HOUR_PX }} className="block w-full border-t border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/40" />))}
            {isToday(d) && nowTop >= 0 && nowTop <= hours.length * HOUR_PX && <div className="pointer-events-none absolute inset-x-0 z-10 h-px bg-red-500" style={{ top: nowTop }}><span className="absolute -left-1 -top-1 h-2 w-2 rounded-full bg-red-500" /></div>}
            {list.map((e) => {
              const top = ((minutes(e.start) - first * 60) / 60) * HOUR_PX;
              const end = e.end > e.start ? e.end : addMinutes(e.start, 60);
              const height = Math.max(30, ((end.getTime() - e.start.getTime()) / 3600000) * HOUR_PX - 2);
              const lane = laneOf.get(e.id) ?? 0;
              return (<button key={e.id} type="button" onClick={() => onEdit(e.resource)} title={`${e.job?.companyName ?? 'Interview'} · ${e.resource.stage}`}
                style={{ top, height, left: `calc(${(lane / laneCount) * 100}% + 2px)`, width: `calc(${100 / laneCount}% - 4px)` }}
                className={cn('absolute z-[5] overflow-hidden rounded-lg border-l-4 px-2 py-1 text-left text-xs font-medium hover:brightness-95', tone(e).pill, e.isCancelled ? 'border-slate-400' : e.isCompleted ? 'border-emerald-500' : isInterviewOverdue(e.resource) ? 'border-red-500' : 'border-teal-500')}>
                <span className="block truncate font-semibold">{e.job?.companyName ?? 'Interview'}</span>
                <span className="block truncate opacity-80">{e.resource.stage} · {format(e.start, 'h:mm')}–{format(end, 'h:mma').toLowerCase()}</span>
              </button>);
            })}
          </div>);
        })}
      </div>
    </div></div>);
}

export default function CalendarPage() {
    const { jobs = [] } = useJobs();
    const { data: allInterviews = [], isLoading } = useAllInterviews();
    const { updateInterview } = useInterviews();
    const [mode, setMode] = useState<Mode>('month');
    const [cursor, setCursor] = useState(() => new Date());
    const [selected, setSelected] = useState(() => new Date());
    const [editing, setEditing] = useState<InterviewRound | null>(null);
    const [formOpen, setFormOpen] = useState(false);
    const [formDate, setFormDate] = useState<Date | null>(null);
    const [resched, setResched] = useState<InterviewRound | null>(null);

    const events = useMemo(() => mapInterviewsToCalendarEvents(allInterviews, jobs), [allInterviews, jobs]);
    const byDay = useMemo(() => {
        const m = new Map<string, CalendarEvent[]>();
        events.forEach((e) => { const k = format(e.start, 'yyyy-MM-dd'); m.set(k, [...(m.get(k) ?? []), e]); });
        m.forEach((list) => list.sort((a, b) => a.start.getTime() - b.start.getTime()));
        return m;
    }, [events]);
    const eventsOn = (d: Date) => byDay.get(format(d, 'yyyy-MM-dd')) ?? [];

    const days = useMemo(() => mode === 'month'
        ? eachDayOfInterval({ start: startOfWeek(startOfMonth(cursor), WEEK), end: endOfWeek(endOfMonth(cursor), WEEK) })
        : mode === 'day' ? [cursor]
        : eachDayOfInterval({ start: startOfWeek(cursor, WEEK), end: endOfWeek(cursor, WEEK) }), [cursor, mode]);

    const shift = (dir: -1 | 1) => setCursor((c) => {
        const n = mode === 'month' ? (dir === 1 ? addMonths(c, 1) : subMonths(c, 1)) : mode === 'week' ? (dir === 1 ? addWeeks(c, 1) : subWeeks(c, 1)) : (dir === 1 ? addDays(c, 1) : subDays(c, 1));
        if (mode === 'day') setSelected(n);
        return n;
    });
    const goToday = () => { const t = new Date(); setCursor(t); setSelected(t); };
    const label = mode === 'month' ? format(cursor, 'MMMM yyyy') : mode === 'day' ? format(cursor, 'EEEE, MMM d, yyyy') : `${format(days[0], 'MMM d')} – ${format(days[6], 'MMM d, yyyy')}`;
    const addOn = (d: Date) => { setEditing(null); setFormDate(d); setFormOpen(true); };
    const edit = (i: InterviewRound) => { setEditing(i); setFormDate(null); setFormOpen(true); };
    const dayEvents = eventsOn(selected);

    if (isLoading) return <Skeleton className="h-[560px] w-full rounded-2xl" />;

    return (<div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="min-w-0 rounded-2xl border border-slate-200/70 bg-white dark:border-slate-800/70 dark:bg-slate-900" aria-label="Interview calendar">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => shift(-1)} aria-label={`Previous ${mode}`}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => shift(1)} aria-label={`Next ${mode}`}><ChevronRight className="h-4 w-4" /></Button>
            <h2 className="ml-1 min-w-[10rem] text-lg font-semibold text-slate-900 dark:text-white" aria-live="polite">{label}</h2>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="h-9" onClick={goToday}>Today</Button>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700" role="group" aria-label="Calendar range">
              {(['month', 'week', 'day'] as const).map((m) => (<button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
                className={cn('min-h-[32px] rounded-md px-3 text-sm font-medium capitalize transition-colors', mode === m ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800')}>{m}</button>))}
            </div>
          </div>
        </header>

        {mode !== 'month' ? <TimeGrid days={days} eventsOn={eventsOn} selected={selected} onSelect={(d) => { setSelected(d); }} onAdd={addOn} onEdit={edit} /> : (<>
        <div className="grid grid-cols-7 border-b border-slate-100 text-center text-xs font-medium uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {WEEKDAYS.map((d) => <div key={d} className="py-2">{d}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day, idx) => {
            const list = eventsOn(day);
            const outside = mode === 'month' && !isSameMonth(day, cursor);
            const isSel = isSameDay(day, selected);
            const max = mode === 'month' ? 3 : 8;
            return (<div key={day.toISOString()} role="button" tabIndex={0} aria-label={`${format(day, 'EEEE, MMMM d')}, ${list.length} interviews`} aria-pressed={isSel}
              onClick={() => setSelected(day)} onDoubleClick={() => addOn(day)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(day); } }}
              className={cn('group relative flex cursor-pointer flex-col gap-1 border-b border-slate-100 p-1.5 text-left transition-colors hover:bg-slate-50 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-slate-800 dark:hover:bg-slate-800/50',
                mode === 'month' ? 'min-h-[64px] sm:min-h-[112px]' : 'min-h-[240px]', idx % 7 !== 6 && 'border-r', outside && 'bg-slate-50/60 text-slate-400 dark:bg-slate-950/40', isSel && 'bg-teal-50/70 dark:bg-teal-950/20')}>
              <div className="flex items-center justify-between">
                <span className={cn('flex h-7 w-7 items-center justify-center rounded-full text-sm font-medium', isToday(day) ? 'bg-teal-600 text-white' : outside ? 'text-slate-400' : 'text-slate-700 dark:text-slate-200', isSel && !isToday(day) && 'ring-2 ring-teal-500')}>{format(day, 'd')}</span>
                <button type="button" tabIndex={-1} onClick={(e) => { e.stopPropagation(); addOn(day); }} aria-label={`Add interview on ${format(day, 'MMM d')}`} className="hidden h-6 w-6 items-center justify-center rounded-md text-slate-400 opacity-0 hover:bg-slate-200 hover:text-slate-700 group-hover:opacity-100 sm:flex dark:hover:bg-slate-700"><Plus className="h-3.5 w-3.5" /></button>
              </div>
              {/* phones: dots only; larger screens: labelled pills */}
              <div className="flex flex-wrap gap-0.5 sm:hidden">{list.slice(0, 4).map((e) => <span key={e.id} className={cn('h-1.5 w-1.5 rounded-full', tone(e).dot)} />)}</div>
              <ul className="hidden min-w-0 flex-col gap-1 sm:flex">
                {list.slice(0, max).map((e) => (<li key={e.id}>
                  <button type="button" onClick={(ev) => { ev.stopPropagation(); setSelected(day); edit(e.resource); }} title={`${e.job?.companyName ?? 'Interview'} · ${e.resource.stage} · ${formatInterviewTime(e.resource)}`}
                    className={cn('flex w-full min-w-0 items-center gap-1 truncate rounded-md px-1.5 py-1 text-left text-xs font-medium hover:brightness-95', tone(e).pill)}>
                    <span className="shrink-0 tabular-nums opacity-80">{format(e.start, 'h:mma').toLowerCase()}</span><span className="truncate">{e.job?.companyName ?? 'Interview'}</span>
                  </button></li>))}
                {list.length > max && <li className="px-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">+{list.length - max} more</li>}
              </ul>
            </div>);
          })}
        </div>
        </>)}
        <footer className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
          {[['bg-teal-500', 'Upcoming'], ['bg-red-500', 'Needs action'], ['bg-emerald-500', 'Completed'], ['bg-slate-400', 'Cancelled']].map(([c, l]) => <span key={l} className="inline-flex items-center gap-1.5"><span className={cn('h-2 w-2 rounded-full', c)} />{l}</span>)}
          <span className="ml-auto hidden sm:inline">Click a time slot (week/day) or double-click a day to add an interview</span>
        </footer>
      </section>

      <aside className="h-fit rounded-2xl border border-slate-200/70 bg-white dark:border-slate-800/70 dark:bg-slate-900 xl:sticky xl:top-6" aria-label="Selected day">
        <header className="flex items-start justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
          <div><p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{isToday(selected) ? 'Today' : format(selected, 'EEEE')}</p>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{format(selected, 'MMMM d, yyyy')}</h3></div>
          <Button size="sm" className="h-9 gap-1.5 bg-teal-600 text-white hover:bg-teal-700" onClick={() => addOn(selected)}><Plus className="h-4 w-4" />Add</Button>
        </header>
        <div className="p-4">
          {dayEvents.length === 0 ? (<div className="flex flex-col items-center gap-2 py-8 text-center"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800"><CalendarClock className="h-5 w-5" /></span><p className="text-sm text-slate-500 dark:text-slate-400">No interviews on this day.</p></div>)
            : (<ul className="space-y-3">{dayEvents.map((e) => {
                const t = tone(e); const i = e.resource;
                return (<li key={e.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{e.job?.companyName ?? 'Unknown company'}</p><p className="truncate text-xs text-slate-500 dark:text-slate-400">{e.job?.role}</p></div>
                    <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs font-medium', t.pill.replace('line-through', ''))}>{t.label}</span>
                  </div>
                  <p className="mt-2 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300"><span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium dark:bg-slate-800">{i.stage}</span><span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{formatInterviewTime(i)}</span></p>
                  {(i.interviewers || i.location) && <p className="mt-2 space-y-0.5 text-xs text-slate-600 dark:text-slate-300">{i.interviewers && <span className="flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-slate-400" />{i.interviewers}</span>}{i.location && <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-slate-400" />{i.location}</span>}</p>}
                  {i.notesMarkdown && <p className="mt-2 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{i.notesMarkdown}</p>}
                  <div className="mt-3 flex items-center gap-1.5">
                    {i.meetingLink && i.status === 'pending' && <a href={/^https?:\/\//i.test(i.meetingLink) ? i.meetingLink : `https://${i.meetingLink}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-600 px-3 text-sm font-medium text-white hover:bg-teal-700"><Video className="h-4 w-4" />Join</a>}
                    {i.status === 'pending' && <Button variant="outline" size="sm" className="h-9 flex-1 gap-1.5" onClick={() => updateInterview({ id: i._id, status: 'completed' })}><Check className="h-4 w-4" />Done</Button>}
                    {i.status === 'pending' && <Button variant="ghost" size="sm" className="h-9 w-9 p-0" onClick={() => setResched(i)} aria-label="Reschedule" title="Reschedule"><CalendarClock className="h-4 w-4" /></Button>}
                    <Button variant="ghost" size="sm" className={cn('h-9 p-0', i.status === 'pending' ? 'w-9' : 'flex-1 gap-1.5 px-3')} onClick={() => edit(i)} aria-label="Edit" title="Edit"><Pencil className="h-4 w-4" />{i.status !== 'pending' && 'Edit'}</Button>
                  </div>
                </li>);
              })}</ul>)}
        </div>
      </aside>

      <InterviewFormDialog open={formOpen} onOpenChange={setFormOpen} interview={editing} defaultDate={formDate} defaultEndDate={formDate ? new Date(formDate.getTime() + 3600000) : null} onSuccess={() => { setEditing(null); setFormDate(null); }} />
      <RescheduleDialog open={resched !== null} onOpenChange={(o) => { if (!o) setResched(null); }} interview={resched} job={resched ? jobs.find((j) => j._id === resched.jobId) ?? null : null} onSuccess={() => setResched(null)} />
    </div>);
}
