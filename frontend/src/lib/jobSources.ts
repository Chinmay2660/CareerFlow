import { JobSource } from '../types';

export const JOB_SOURCE_OPTIONS: { value: JobSource; label: string }[] = [
    { value: 'linkedin', label: 'LinkedIn' },
    { value: 'referral', label: 'Referral' },
    { value: 'recruiter', label: 'Recruiter' },
    { value: 'company_site', label: 'Company Site' },
    { value: 'job_board', label: 'Job Board' },
    { value: 'other', label: 'Other' },
];

export function getJobSourceLabel(source?: JobSource, other?: string): string {
    if (!source) return '';
    if (source === 'other' && other?.trim()) return other.trim();
    return JOB_SOURCE_OPTIONS.find((o) => o.value === source)?.label ?? source;
}
