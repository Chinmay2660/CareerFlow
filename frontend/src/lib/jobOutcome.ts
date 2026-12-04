import { Job } from '../types';

/**
 * One answer to "where does this application stand?". The board column says which stage a job is in;
 * `outcome` (+ `closeReason`) says what happened. Per-stage statuses and interview results no longer
 * have to be reconciled by hand. Jobs saved before outcomes existed are derived from their legacy stage statuses.
 */
export type OutcomeValue = 'open' | 'offer' | 'accepted' | 'closed';
export type JobOutcome = { kind: OutcomeValue; label: string };

export const CLOSE_REASONS = ['Rejected', 'Position closed', 'Offer declined', 'No response', 'Withdrew', 'Budget issue', 'Notice period issue', 'Other'] as const;

const LEGACY_CLOSED: Record<string, string> = {
    'Rejected': 'Rejected', 'Offer Declined': 'Offer declined', 'Position Closed': 'Position closed', 'No Offer': 'No offer',
    'Abandoned by HR': 'No response', 'Back Off': 'Withdrew', 'Budget Issue': 'Budget issue', 'Notice Period Issue': 'Notice period issue',
};

export function getEditableOutcome(job: Job, offerColumnIds: string[] = []): { outcome: OutcomeValue; closeReason: string } {
    if (job.outcome) return { outcome: job.outcome, closeReason: job.closeReason ?? '' };
    const stages = [...(job.interviewStages ?? [])].sort((a, b) => a.order - b.order);
    const last = stages[stages.length - 1]?.status;
    if (last && LEGACY_CLOSED[last]) return { outcome: 'closed', closeReason: LEGACY_CLOSED[last] };
    if (last === 'Offer Accepted') return { outcome: 'accepted', closeReason: '' };
    if (last === 'Offer Received' || offerColumnIds.includes(job.columnId)) return { outcome: 'offer', closeReason: '' };
    return { outcome: 'open', closeReason: '' };
}

export function getJobOutcome(job: Job, offerColumnIds: string[] = []): JobOutcome {
    const { outcome, closeReason } = getEditableOutcome(job, offerColumnIds);
    if (outcome === 'closed') return { kind: 'closed', label: closeReason || 'Closed' };
    if (outcome === 'accepted') return { kind: 'accepted', label: 'Offer accepted' };
    if (outcome === 'offer') return { kind: 'offer', label: 'Offer' };
    return { kind: 'open', label: 'In progress' };
}

export const outcomeChipClass = (kind: OutcomeValue) => kind === 'closed'
    ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
    : kind === 'offer' || kind === 'accepted'
        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
        : '';
