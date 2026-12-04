import { Calendar, CalendarClock } from 'lucide-react';
import { differenceInCalendarDays, format, isPast, isToday, startOfDay } from 'date-fns';
import { memo, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { chipColors } from '../lib/color';
import { Job } from '../types';
import { useColumns } from '../hooks/useColumns';
import { useAllInterviews } from '../hooks/useAllInterviews';
import { getInterviewDate, isInterviewPast } from '../lib/interviewUtils';
import { getJobOutcome, outcomeChipClass } from '../lib/jobOutcome';
import { getOfferColumnIds } from '../lib/jobFilters';
import { deadlineLabel, deadlineTone } from '../lib/deadline';

/** The at-a-glance content of a job (used by the board card and the grid tile). */
function JobSummary({ job, inColumn = false }: { job: Job; inColumn?: boolean }) {
    const { columns = [] } = useColumns();
    const { data: interviews = [] } = useAllInterviews();
    const currentColumn = columns.find((c) => c._id === job.columnId);
    const nextInterview = useMemo(() => interviews
        .filter((i) => i.jobId === job._id && i.status === 'pending' && !isInterviewPast(i))
        .sort((x, y) => getInterviewDate(x).getTime() - getInterviewDate(y).getTime())[0], [interviews, job._id]);
    const outcome = useMemo(() => getJobOutcome(job, getOfferColumnIds(columns)), [job, columns]);
    const deadline = job.deadline ? new Date(job.deadline) : null;
    const deadlineSoon = deadline ? differenceInCalendarDays(deadline, new Date()) <= 7 : false;
    const followUp = job.nextActionDate ? new Date(job.nextActionDate) : null;
    const followUpOverdue = followUp ? isPast(startOfDay(followUp)) && !isToday(followUp) : false;
    const entered = [...(job.stageHistory ?? [])].reverse().find((h) => h.columnId === job.columnId)?.enteredDate;
    const daysInStage = entered ? differenceInCalendarDays(new Date(), new Date(entered)) : 0;
    const showOffer = job.offerDeadline && outcome.kind === 'offer';
    return (
        <div className={cn('space-y-2.5', outcome.kind === 'closed' && 'opacity-60')}>
          <div className="space-y-0.5">
            <h4 className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white text-sm sm:text-base leading-tight">
              {job.priority && (<span title={`${job.priority} priority`} aria-label={`${job.priority} priority`} className={cn('h-2 w-2 shrink-0 rounded-full', job.priority === 'high' ? 'bg-red-500' : job.priority === 'medium' ? 'bg-amber-500' : 'bg-slate-400')} />)}
              {job.companyName}
            </h4>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{job.role}</p>
          </div>

          {currentColumn && !inColumn && (<span className="inline-block px-2 py-0.5 text-xs font-medium rounded" style={chipColors(currentColumn.color || '#14b8a6')}>
              {currentColumn.title}
            </span>)}

          {outcome.kind !== 'open' && (<span className={cn('inline-block px-2 py-0.5 text-xs font-medium rounded', outcomeChipClass(outcome.kind))}>{outcome.label}</span>)}

          {showOffer && (<div className={cn('flex items-center gap-1.5 text-xs font-medium', deadlineTone(job.offerDeadline!) === 'danger' ? 'text-red-600 dark:text-red-400' : deadlineTone(job.offerDeadline!) === 'warn' ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-300')}>
              <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Offer {deadlineLabel(job.offerDeadline!).toLowerCase()}</span>
            </div>)}

          {nextInterview && (<div className="flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-300">
              <CalendarClock className="w-3.5 h-3.5 flex-shrink-0" />
              <span>Interview {format(getInterviewDate(nextInterview), 'MMM d')}</span>
            </div>)}

          {deadline && deadlineSoon && (<div className="flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
              <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{isPast(startOfDay(deadline)) && !isToday(deadline) ? 'Deadline passed' : `Apply by ${format(deadline, 'MMM d')}`}</span>
            </div>)}

          {followUp && (<div className={cn('flex items-center gap-1.5 text-xs font-medium', followUpOverdue ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400')}>
              <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{followUpOverdue ? 'Follow up overdue' : `Follow up ${format(followUp, 'MMM d')}`}</span>
            </div>)}

          {inColumn && outcome.kind === 'open' && daysInStage >= 3 && (<p className="text-xs text-slate-400 dark:text-slate-500">{daysInStage}d in this stage</p>)}

        </div>
    );
}
export default memo(JobSummary);
