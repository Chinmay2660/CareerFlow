import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export const TONES = {
    teal: 'bg-teal-500/15 text-teal-600 dark:text-teal-300',
    amber: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
    emerald: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
    violet: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
    rose: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
    sky: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
    orange: 'bg-orange-500/15 text-orange-600 dark:text-orange-300',
    slate: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
} as const;
export type Tone = keyof typeof TONES;

/** One card shape for the whole dashboard: icon + title + subtitle on the left, a count or link on the right, then the body. */
export function DashCard({ span, title, description, icon, tone, badge, badgeDanger, to, linkLabel = 'View all', children, className }: {
    span?: string; title: string; description?: string; icon: React.ReactNode; tone: Tone; badge?: number; badgeDanger?: boolean; to?: string; linkLabel?: string; children: React.ReactNode; className?: string;
}) {
    return (<section className={cn('col-span-12', span, 'flex min-w-0 flex-col rounded-2xl border border-slate-200/70 bg-white transition-shadow hover:shadow-md dark:border-slate-800/70 dark:bg-slate-900', className)}>
      <header className="flex items-start justify-between gap-3 p-5 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', TONES[tone])}>{icon}</span>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
            {description && <p className="truncate text-xs text-slate-500 dark:text-slate-400">{description}</p>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {badge !== undefined && <span className={cn('min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums', badge > 0 && badgeDanger ? 'bg-red-500/15 text-red-600 dark:text-red-400' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300')}>{badge}</span>}
          {to && <Link to={to} className="group/link inline-flex min-h-[32px] items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300"><span className="underline decoration-teal-600/40 decoration-1 underline-offset-4 transition-colors group-hover/link:decoration-current dark:decoration-teal-300/40">{linkLabel}</span><span aria-hidden>→</span></Link>}
        </div>
      </header>
      <div className="flex flex-1 flex-col px-5 pb-5">{children}</div>
    </section>);
}
