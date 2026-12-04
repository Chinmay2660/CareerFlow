import { Skeleton } from './ui/skeleton';
import { cn } from '@/lib/utils';

/** Loading placeholders that mirror the real pages (same grid, same card shapes), content only: the app shell is drawn by Layout. */
const card = 'rounded-2xl border border-slate-200/70 bg-white dark:border-slate-800/70 dark:bg-slate-900';

function Header({ action = true, sub = true }: { action?: boolean; sub?: boolean }) {
    return (<div className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-2"><Skeleton className="h-8 w-44" />{sub && <Skeleton className="h-4 w-72 max-w-full" />}</div>
      {action && <div className="flex gap-2"><Skeleton className="h-10 w-28 rounded-lg" /><Skeleton className="h-10 w-24 rounded-lg" /></div>}
    </div>);
}
const Tile = () => (<div className={cn(card, 'flex items-center gap-4 p-5')}><Skeleton className="h-12 w-12 rounded-xl" /><div className="space-y-2"><Skeleton className="h-7 w-12" /><Skeleton className="h-3.5 w-28" /></div></div>);
const Row = () => (<div className="flex items-center gap-3 py-2.5"><Skeleton className="h-9 w-9 rounded-full" /><div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-1/2" /><Skeleton className="h-3 w-1/3" /></div><Skeleton className="h-6 w-16 rounded-full" /></div>);

/** Dashboard home: 4 stat tiles + the bento of lists and charts. */
export function DashboardSkeleton() {
    return (<div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <Header />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Tile key={i} />)}</div>
      <div className="grid grid-cols-12 gap-4">
        {[6, 6, 4, 4, 4].map((span, i) => (<div key={i} className={cn(card, 'col-span-12 p-5', span === 6 ? 'lg:col-span-6' : 'lg:col-span-6 xl:col-span-4')}>
            <div className="mb-3 flex items-center gap-3"><Skeleton className="h-10 w-10 rounded-xl" /><div className="space-y-1.5"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-24" /></div></div>
            {[0, 1, 2].map((r) => <Row key={r} />)}
          </div>))}
        <div className={cn(card, 'col-span-12 p-5 xl:col-span-8')}><Skeleton className="mb-4 h-5 w-40" /><Skeleton className="h-[240px] w-full rounded-lg" /></div>
        <div className={cn(card, 'col-span-12 p-5 xl:col-span-4')}><Skeleton className="mb-4 h-5 w-36" />{[0, 1, 2, 3].map((r) => <Skeleton key={r} className="mb-4 h-3 w-full" />)}</div>
      </div>
    </div>);
}

/** Job board: toolbar + stage columns with cards. */
export function BoardSkeleton() {
    return (<div className="space-y-6" aria-busy="true" aria-label="Loading board">
      <Header />
      <div className="space-y-3"><div className="flex gap-2"><Skeleton className="h-10 w-52 rounded-lg" /><Skeleton className="h-10 flex-1 rounded-lg" /></div><div className="flex gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-8 w-32 rounded-full" />)}</div></div>
      <div className="flex gap-4 overflow-hidden">
        {[3, 2, 2, 2].map((n, i) => (<div key={i} className="w-[300px] shrink-0 space-y-3 rounded-2xl bg-slate-100/70 p-4 dark:bg-slate-900/60">
            <div className="flex items-center justify-between"><Skeleton className="h-5 w-28" /><Skeleton className="h-5 w-6 rounded-full" /></div>
            {Array.from({ length: n }).map((_, j) => (<div key={j} className={cn(card, 'space-y-2 p-4')}><Skeleton className="h-4 w-32" /><Skeleton className="h-3.5 w-24" /><Skeleton className="h-3 w-20" /></div>))}
          </div>))}
      </div>
    </div>);
}

/** Interviews: summary tiles, the view switch and the calendar. */
export function InterviewsSkeleton() {
    return (<div className="space-y-6" aria-busy="true" aria-label="Loading interviews">
      <Header />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Tile key={i} />)}</div>
      <Skeleton className="h-10 w-48 rounded-lg" />
      <div className={cn(card, 'p-4')}>
        <div className="mb-4 flex items-center justify-between"><Skeleton className="h-9 w-40" /><Skeleton className="h-9 w-44 rounded-lg" /></div>
        <div className="grid grid-cols-7 gap-1.5">{Array.from({ length: 35 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)}</div>
      </div>
    </div>);
}

/** HR contacts: filters and a table. */
export function HrContactsSkeleton() {
    return (<div className="space-y-6" aria-busy="true" aria-label="Loading contacts">
      <Header />
      <div className="flex gap-2"><Skeleton className="h-10 flex-1 rounded-lg" /><Skeleton className="h-10 w-40 rounded-lg" /><Skeleton className="h-10 w-48 rounded-lg" /></div>
      <div className={cn(card, 'divide-y divide-slate-100 overflow-hidden dark:divide-slate-800')}>
        <Skeleton className="h-11 w-full rounded-none" />
        {Array.from({ length: 6 }).map((_, i) => (<div key={i} className="flex items-center gap-6 px-4 py-4"><Skeleton className="h-4 w-28" /><Skeleton className="h-4 w-32" /><Skeleton className="h-4 w-32" /><Skeleton className="hidden h-4 w-40 sm:block" /><Skeleton className="ml-auto h-6 w-24 rounded-full" /></div>))}
      </div>
    </div>);
}

/** Resumes: upload zone and file cards. */
export function ResumeSkeleton() {
    return (<div className="space-y-6" aria-busy="true" aria-label="Loading resumes">
      <Header />
      <Skeleton className="h-16 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (<div key={i} className={cn(card, 'p-5')}>
            <div className="flex gap-3"><Skeleton className="h-12 w-12 rounded-xl" /><div className="space-y-2"><Skeleton className="h-4 w-44" /><Skeleton className="h-3 w-28" /></div></div>
            <div className="mt-6 flex gap-2"><Skeleton className="h-10 flex-1 rounded-lg" /><Skeleton className="h-10 w-10 rounded-lg" /><Skeleton className="h-10 w-10 rounded-lg" /><Skeleton className="h-10 w-10 rounded-lg" /></div>
          </div>))}
      </div>
    </div>);
}

/** Generic page: heading plus a couple of blocks (drawers over the board, callbacks). */
export function MinimalSkeleton() {
    return (<div className="space-y-6" aria-busy="true"><Header action={false} /><Skeleton className="h-64 w-full rounded-2xl" /></div>);
}

/** Whole-app placeholder (sidebar, top bar, content) while the shell and the sign-in check load, so nothing jumps when the real layout arrives. */
export function AppShellSkeleton() {
    return (<div className="min-h-screen bg-slate-50 dark:bg-slate-950" aria-busy="true" aria-label="Loading CareerFlow">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:block">
        <div className="mb-6 flex items-center gap-2"><Skeleton className="h-8 w-8 rounded-lg" /><Skeleton className="h-5 w-28" /></div>
        <div className="space-y-2">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-10 w-full rounded-lg" />)}</div>
      </aside>
      <div className="lg:pl-64">
        <div className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 lg:h-16 lg:px-8"><Skeleton className="h-5 w-28" /><div className="flex gap-2"><Skeleton className="h-10 w-48 rounded-lg" /><Skeleton className="h-10 w-24 rounded-lg" /></div></div>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8"><DashboardSkeleton /></main>
      </div>
    </div>);
}

/** First paint: logo and a shimmering bar; matches the static splash in index.html. */
export function Splash() {
    return (<div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-slate-50 dark:bg-slate-950" role="status" aria-label="Loading CareerFlow">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600 shadow-lg shadow-teal-600/25"><svg viewBox="0 0 24 24" className="h-7 w-7 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg></span>
      <span className="text-lg font-bold text-slate-900 dark:text-white">CareerFlow</span>
      <Skeleton className="h-1 w-32 rounded-full" />
    </div>);
}
