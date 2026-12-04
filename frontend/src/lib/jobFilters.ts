import { Column, InterviewRound, Job } from '../types';
import { getInterviewDate, isInterviewPast } from './interviewUtils';

export interface KanbanFilterState {
    search: string;
    columnId: string;
    hasUpcomingInterview: boolean;
    offerStageOnly: boolean;
    followUpDue: boolean;
}

export const DEFAULT_KANBAN_FILTERS: KanbanFilterState = {
    search: '',
    columnId: '',
    hasUpcomingInterview: false,
    offerStageOnly: false,
    followUpDue: false,
};

export function filterJobs(
    jobs: Job[],
    filters: KanbanFilterState,
    interviews: InterviewRound[] = [],
    offerColumnIds: string[] = [],
): Job[] {
    const q = filters.search.trim().toLowerCase();

    return jobs.filter((job) => {
        if (q) {
            const hay = `${job.companyName} ${job.role} ${job.location}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        if (filters.columnId && job.columnId !== filters.columnId) return false;
        if (filters.offerStageOnly && !offerColumnIds.includes(job.columnId)) return false;
        if (filters.followUpDue) {
            if (!job.nextActionDate) return false;
            const d = new Date(job.nextActionDate); d.setHours(0, 0, 0, 0);
            const today = new Date(); today.setHours(0, 0, 0, 0);
            if (d > today || job.outcome === 'closed') return false;
        }
        if (filters.hasUpcomingInterview) {
            const hasUpcoming = interviews.some(
                (i) => i.jobId === job._id && i.status === 'pending' && !isInterviewPast(i),
            );
            if (!hasUpcoming) return false;
        }
        return true;
    });
}

export function getJobsDueForFollowUp(jobs: Job[]): Job[] {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return jobs
        .filter((job) => {
            if (!job.nextActionDate) return false;
            const actionDate = new Date(job.nextActionDate);
            actionDate.setHours(0, 0, 0, 0);
            return actionDate <= today;
        })
        .sort((a, b) => new Date(a.nextActionDate!).getTime() - new Date(b.nextActionDate!).getTime());
}

/** Offer stages: columns explicitly flagged, or (legacy fallback) a column titled "Offer". */
export function getOfferColumnIds(columns: Column[]): string[] {
    const flagged = columns.filter((c) => c.isOfferStage);
    const source = flagged.length > 0 ? flagged : columns.filter((c) => c.title.trim().toLowerCase() === 'offer');
    return source.map((c) => c._id);
}
