import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useJobs } from './useJobs';
import { ALL_INTERVIEWS_QUERY_KEY } from './useAllInterviews';
import { getInterviewDate, isInterviewOverdue, isInterviewPast } from '../lib/interviewUtils';
import { differenceInHours, startOfDay } from 'date-fns';
import { HrContactRecord, InterviewRound } from '../types';

const REMINDER_STORAGE_KEY = 'interview-reminders-sent';
const CHECK_INTERVAL_MS = 5 * 60 * 1000;

function getSentIds(): Set<string> {
    try {
        const raw = localStorage.getItem(REMINDER_STORAGE_KEY);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw) as string[];
        const today = startOfDay(new Date()).toISOString();
        return new Set(parsed.filter((id) => id.endsWith(`:${today}`)));
    }
    catch {
        return new Set();
    }
}

function markSent(interviewId: string): void {
    const sent = getSentIds();
    const today = startOfDay(new Date()).toISOString();
    sent.add(`${interviewId}:${today}`);
    localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify([...sent]));
}

const REMINDERS_EVENT = 'careerflow:reminders-changed';

/** Interview reminders use browser notifications, which we only request when the user asks for them. */
export function useReminderPermission() {
    const supported = typeof Notification !== 'undefined';
    const [permission, setPermission] = useState<NotificationPermission>(supported ? Notification.permission : 'denied');
    const enable = async () => {
        if (!supported) return;
        const result = await Notification.requestPermission();
        setPermission(result);
        window.dispatchEvent(new Event(REMINDERS_EVENT));
    };
    return { supported, permission, enable };
}

export function useInterviewReminders(): void {
    const queryClient = useQueryClient();
    const { jobs = [] } = useJobs();
    const [permissionTick, setPermissionTick] = useState(0);

    // Re-evaluate when the user enables reminders from the UI (we never prompt on load)
    useEffect(() => {
        const bump = () => setPermissionTick((t) => t + 1);
        window.addEventListener(REMINDERS_EVENT, bump);
        return () => window.removeEventListener(REMINDERS_EVENT, bump);
    }, []);

    useEffect(() => {
        if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

        const check = () => {
            const interviews = queryClient.getQueryData<InterviewRound[]>(ALL_INTERVIEWS_QUERY_KEY) ?? [];
            const sent = getSentIds();
            const now = new Date();

            interviews.forEach((interview) => {
                if (interview.status !== 'pending' || !interview._id) return;
                const key = `${interview._id}:${startOfDay(now).toISOString()}`;
                if (sent.has(key)) return;

                const interviewDate = getInterviewDate(interview);
                const hoursUntil = differenceInHours(interviewDate, now);

                const shouldNotify = isInterviewOverdue(interview)
                    || (!isInterviewPast(interview) && hoursUntil >= 0 && hoursUntil <= 24);

                if (!shouldNotify) return;

                const job = jobs.find((j) => j._id === interview.jobId);
                const title = isInterviewOverdue(interview)
                    ? 'Overdue interview'
                    : 'Upcoming interview';
                const body = `${job?.companyName ?? 'Company'} — ${interview.stage}${interview.time ? ` at ${interview.time}` : ''}`;

                new Notification(title, { body, tag: interview._id });
                markSent(interview._id);
            });

            // Follow-ups due today (or overdue) for applications and recruiters: one notification each per day
            const notifyOnce = (id: string, title: string, body: string) => {
                if (getSentIds().has(`${id}:${startOfDay(now).toISOString()}`)) return;
                new Notification(title, { body, tag: id });
                markSent(id);
            };
            jobs.forEach((job) => {
                if (job.nextActionDate && startOfDay(new Date(job.nextActionDate)) <= startOfDay(now) && job.outcome !== 'closed') {
                    notifyOnce(`job-${job._id}`, 'Follow up due', `${job.companyName} — ${job.role}`);
                }
            });
            (queryClient.getQueryData<HrContactRecord[]>(['hr-contacts', 'all']) ?? []).forEach((c) => {
                if (c.nextFollowUpAt && startOfDay(new Date(c.nextFollowUpAt)) <= startOfDay(now)) {
                    notifyOnce(`contact-${c._id}`, 'Recruiter follow-up due', `${c.hrName || c.companyName || 'Contact'}${c.companyName ? ` · ${c.companyName}` : ''}`);
                }
            });
        };

        check();
        const interval = setInterval(check, CHECK_INTERVAL_MS);
        const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
            if (event.type === 'updated' && (event.query.queryKey[0] === 'interviews' || event.query.queryKey[0] === 'hr-contacts')) {
                check();
            }
        });
        return () => {
            clearInterval(interval);
            unsubscribe();
        };
    }, [queryClient, jobs, permissionTick]);
}
