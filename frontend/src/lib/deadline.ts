import { differenceInCalendarDays, format } from 'date-fns';

/** "Expires in 3d", "Expires today", "Expired 2d ago" for an offer or application deadline. */
export function deadlineLabel(iso: string): string {
    const days = differenceInCalendarDays(new Date(iso), new Date());
    if (days < 0) return `Expired ${-days}d ago`;
    if (days === 0) return 'Expires today';
    if (days <= 14) return `Expires in ${days}d`;
    return `Expires ${format(new Date(iso), 'MMM d')}`;
}
export function deadlineTone(iso: string): 'danger' | 'warn' | 'calm' {
    const days = differenceInCalendarDays(new Date(iso), new Date());
    return days <= 2 ? 'danger' : days <= 7 ? 'warn' : 'calm';
}
