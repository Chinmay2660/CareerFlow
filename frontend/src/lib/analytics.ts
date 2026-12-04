import { getJobSourceLabel } from './jobSources';
import { getEditableOutcome } from './jobOutcome';
import { differenceInDays } from 'date-fns';
import { Column, Job, ResumeVersion } from '../types';

export interface FunnelStage {
    name: string;
    count: number;
    conversionRate: number;
    avgDays: number | null;
    color?: string;
}

export function buildFunnelData(jobs: Job[], columns: Column[]): FunnelStage[] {
    const sortedColumns = [...columns].sort((a, b) => a.order - b.order);
    const total = jobs.length || 1;

    return sortedColumns.map((column, idx) => {
        const jobsInStage = jobs.filter((job) =>
            (job.interviewStages ?? []).some((s) => s.stageId === column._id),
        );
        const count = jobsInStage.length;

        let avgDays: number | null = null;
        const dayCounts: number[] = [];
        jobsInStage.forEach((job) => {
            const entry = (job.stageHistory ?? []).find((h) => h.columnId === column._id);
            if (!entry) return;
            const entered = new Date(entry.enteredDate);
            const nextHistory = (job.stageHistory ?? [])
                .filter((h) => new Date(h.enteredDate) > entered)
                .sort((a, b) => new Date(a.enteredDate).getTime() - new Date(b.enteredDate).getTime())[0];
            const end = nextHistory ? new Date(nextHistory.enteredDate) : new Date();
            dayCounts.push(Math.max(0, differenceInDays(end, entered)));
        });
        if (dayCounts.length > 0) {
            avgDays = Math.round(dayCounts.reduce((a, b) => a + b, 0) / dayCounts.length);
        }

        const prevCount = idx === 0 ? total : sortedColumns.slice(0, idx).reduce((max, col) => {
            const c = jobs.filter((j) => (j.interviewStages ?? []).some((s) => s.stageId === col._id)).length;
            return Math.max(max, c);
        }, 0);

        return {
            name: column.title,
            count,
            conversionRate: prevCount > 0 ? Math.round((count / prevCount) * 100) : 0,
            avgDays,
            color: column.color,
        };
    });
}

export interface RejectionInsight {
    stage: string;
    company: string;
    status: string;
}

export function buildRejectionInsights(jobs: Job[]): { byStatus: Record<string, number>; byCompany: Record<string, number>; items: RejectionInsight[] } {
    const byStatus: Record<string, number> = {};
    const byCompany: Record<string, number> = {};
    const items: RejectionInsight[] = [];

    jobs.forEach((job) => {
        const { outcome, closeReason } = getEditableOutcome(job);
        if (outcome !== 'closed') return;
        const reason = closeReason || 'Closed';
        byStatus[reason] = (byStatus[reason] ?? 0) + 1;
        byCompany[job.companyName] = (byCompany[job.companyName] ?? 0) + 1;
        const stages = [...(job.interviewStages ?? [])].sort((x, y) => x.order - y.order);
        items.push({ stage: stages[stages.length - 1]?.stageName ?? 'Unknown', company: job.companyName, status: reason });
    });

    return { byStatus, byCompany, items };
}

export interface ResumePerformance {
    resumeId: string;
    resumeName: string;
    totalJobs: number;
    callbacks: number;
    offers: number;
}

export function buildResumePerformance(jobs: Job[], resumes: ResumeVersion[]): ResumePerformance[] {
    const map = new Map<string, ResumePerformance>();

    jobs.forEach((job) => {
        if (!job.resumeVersion) return;
        const resume = resumes.find((r) => r._id === job.resumeVersion);
        const key = job.resumeVersion;
        const existing = map.get(key) ?? {
            resumeId: key,
            resumeName: resume?.name ?? 'Unknown',
            totalJobs: 0,
            callbacks: 0,
            offers: 0,
        };
        existing.totalJobs += 1;
        const stages = job.interviewStages ?? [];
        const pastApplied = stages.some((s) => s.order > 0);
        if (pastApplied) existing.callbacks += 1;
        if (['offer', 'accepted'].includes(getEditableOutcome(job).outcome)) {
            existing.offers += 1;
        }
        map.set(key, existing);
    });

    return [...map.values()].sort((a, b) => b.callbacks - a.callbacks);
}

export interface OfferComparisonRow {
    jobId: string;
    companyName: string;
    role: string;
    offeredCtc?: number;
    offeredFixed?: number;
    offeredVariables?: number;
    offeredRSU?: number;
    expectedCtc?: number | null;
    offerDeadline?: string | null;
    currency?: string;
    payPeriod?: 'yearly' | 'monthly';
}

export function buildOfferComparison(jobs: Job[], offerColumnIds: string[]): OfferComparisonRow[] {
    return jobs
        .filter((job) => offerColumnIds.includes(job.columnId) || job.offeredCtc)
        .map((job) => ({
            jobId: job._id,
            companyName: job.companyName,
            role: job.role,
            offeredCtc: job.offeredCtc,
            offeredFixed: job.offeredCompensationFixed,
            offeredVariables: job.offeredCompensationVariables,
            offeredRSU: job.offeredCompensationRSU,
            expectedCtc: job.expectedCtc,
            offerDeadline: job.offerDeadline,
            currency: job.currency,
            payPeriod: job.payPeriod,
        }))
        .sort((a, b) => (b.offeredCtc ?? 0) - (a.offeredCtc ?? 0));
}


export interface SourceStat { source: string; total: number; replies: number; offers: number; rate: number }

/** Which channels actually get replies: a reply means the application moved past the first stage or reached an offer. */
export function buildSourceStats(jobs: Job[]): SourceStat[] {
    const map = new Map<string, SourceStat>();
    jobs.forEach((job) => {
        const key = getJobSourceLabel(job.jobSource, job.jobSourceOther) || 'Not set';
        const row = map.get(key) ?? { source: key, total: 0, replies: 0, offers: 0, rate: 0 };
        row.total += 1;
        const outcome = getEditableOutcome(job).outcome;
        if ((job.interviewStages ?? []).some((st) => st.order > 0) || outcome === 'offer' || outcome === 'accepted') row.replies += 1;
        if (outcome === 'offer' || outcome === 'accepted') row.offers += 1;
        map.set(key, row);
    });
    return [...map.values()].map((r) => ({ ...r, rate: r.total ? Math.round((r.replies / r.total) * 100) : 0 })).sort((a, b) => b.rate - a.rate || b.total - a.total);
}
