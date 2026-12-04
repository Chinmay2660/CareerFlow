import { useEffect, useRef, useState, memo, useMemo } from 'react';
import { useColumns } from '../hooks/useColumns';
import { useJobs } from '../hooks/useJobs';
import { useAllInterviews } from '../hooks/useAllInterviews';
import KanbanBoard from '../components/KanbanBoard';
import { JobGrid, JobTable } from '../components/JobViews';
import KanbanFilters from '../components/KanbanFilters';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui/button';
import { Plus, Briefcase, Download } from 'lucide-react';
import { downloadTextFile, toCsv } from '../lib/csv';
import { getJobOutcome } from '../lib/jobOutcome';
import ClosedLane from '../components/ClosedLane';
import AddStageDialog from '../components/AddStageDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DEFAULT_KANBAN_FILTERS, filterJobs, getOfferColumnIds } from '../lib/jobFilters';

function DashboardPage() {
    const { columns = [], createColumn, isLoading } = useColumns();
    const { jobs = [], isLoading: jobsLoading } = useJobs();
    const isFirstRun = !jobsLoading && !isLoading && jobs.length === 0;
    const { data: interviews = [] } = useAllInterviews();
    const [filters, setFilters] = useState(DEFAULT_KANBAN_FILTERS);
    const [view, setViewState] = useState<'kanban' | 'table' | 'grid'>(() => {
        try { const v = localStorage.getItem('board-view'); return v === 'table' || v === 'grid' ? v : 'kanban'; } catch { return 'kanban'; }
    });
    const setView = (v: 'kanban' | 'table' | 'grid') => { setViewState(v); try { localStorage.setItem('board-view', v); } catch { /* storage blocked */ } };
    const [isColumnFormOpen, setIsColumnFormOpen] = useState(false);
    const hasInitialized = useRef(false);
    const [params, setParams] = useSearchParams();
    // Shortcut targets: ?new=1 opens the add-job dialog, ?focus=search focuses the search box
    const navigate = useNavigate();
    const setIsJobFormOpen = (open: boolean) => { if (open) navigate('/dashboard/jobs/new'); };
    // Old ?new=1 links go to the add-job page
    useEffect(() => { if (params.get('new')) navigate('/dashboard/jobs/new', { replace: true }); }, [params, navigate]);
    // Dashboard tiles deep-link here with a ready-made filter (?filter=followup|interview|offer)
    const filterParam = params.get('filter');
    const [appliedParam, setAppliedParam] = useState<string | null>(null);
    if (filterParam !== appliedParam) {
        setAppliedParam(filterParam);
        if (filterParam) {
            setFilters({ ...DEFAULT_KANBAN_FILTERS, followUpDue: filterParam === 'followup', hasUpcomingInterview: filterParam === 'interview', offerStageOnly: filterParam === 'offer' });
            setViewState('kanban');
        }
    }
    useEffect(() => { if (filterParam) setParams({}, { replace: true }); }, [filterParam, setParams]);
    useEffect(() => {
        if (params.get('focus') === 'search') {
            setParams({}, { replace: true });
            requestAnimationFrame(() => document.getElementById('job-search')?.focus());
        }
    }, [params, setParams]);
    useEffect(() => {
        if (!isLoading && columns.length === 0 && !hasInitialized.current) {
            hasInitialized.current = true;
            const defaultColumns = [
                { title: 'Applied', color: '#14b8a6' },
                { title: 'Recruiter Call', color: '#3b82f6' },
                { title: 'OA', color: '#8b5cf6' },
                { title: 'Phone Screen', color: '#ec4899' },
                { title: 'Onsite', color: '#f97316' },
                { title: 'Offer', color: '#22c55e', isOfferStage: true },
            ];
            defaultColumns.forEach(({ title, color, isOfferStage }: { title: string; color: string; isOfferStage?: boolean }, index) => {
                createColumn({ title, order: index, color, isOfferStage, silent: true });
            });
        }
    }, [columns.length, createColumn, isLoading]);

    const offerColumnIds = useMemo(
        () => getOfferColumnIds(columns),
        [columns],
    );
    const filteredJobs = useMemo(
        () => filterJobs(jobs, filters, interviews, offerColumnIds),
        [jobs, filters, interviews, offerColumnIds],
    );
    // closed applications leave the stage columns and wait in their own lane
    const openJobs = useMemo(() => filteredJobs.filter((j) => getJobOutcome(j, offerColumnIds).kind !== 'closed'), [filteredJobs, offerColumnIds]);
    const closedJobs = useMemo(() => filteredJobs.filter((j) => getJobOutcome(j, offerColumnIds).kind === 'closed'), [filteredJobs, offerColumnIds]);
    const exportJobs = () => {
        const stage = (id: string) => columns.find((c) => c._id === id)?.title ?? '';
        const header = ['Company', 'Role', 'Stage', 'Status', 'Priority', 'Applied', 'Next action', 'Location', 'Source', 'URL', 'CTC min', 'CTC max', 'Notes'];
        const rows = filteredJobs.map((j) => [j.companyName, j.role, stage(j.columnId), getJobOutcome(j, offerColumnIds).label, j.priority ?? '', j.appliedDate?.slice(0, 10) ?? '', j.nextActionDate?.slice(0, 10) ?? '', j.location ?? '', j.jobSource ?? '', j.jobUrl ?? '', String(j.ctcMin ?? ''), String(j.ctcMax ?? ''), j.notesMarkdown ?? '']);
        downloadTextFile('jobs.csv', toCsv([header, ...rows]));
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Job Board"
                description="Drag cards between stages. Follow-ups and interviews live on Today."
                actions={(
                    <>
                        <Button onClick={() => setIsJobFormOpen(true)} title="Add job (N)" className="flex-1 sm:flex-none">
                            <Plus className="w-4 h-4 mr-2" />
                            Add job
                        </Button>
                        <Button variant="outline" onClick={exportJobs} disabled={filteredJobs.length === 0} className="flex-1 sm:flex-none">
                            <Download className="w-4 h-4 mr-2" />
                            Export
                        </Button>
                        <Button variant="outline" onClick={() => setIsColumnFormOpen(true)} className="flex-1 sm:flex-none">
                            <Plus className="w-4 h-4 mr-2" />
                            Add Stage
                        </Button>
                    </>
                )}
            />

            {isFirstRun ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-12 text-center">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 dark:bg-teal-950/40">
                        <Briefcase className="h-7 w-7 text-teal-600 dark:text-teal-400" />
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Add your first job application</h2>
                    <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                        Start with just a company and role. You can add interview rounds, contacts and a follow-up date later.
                    </p>
                    <Button onClick={() => setIsJobFormOpen(true)} className="mt-5 bg-teal-600 hover:bg-teal-700 text-white">
                        <Plus className="w-4 h-4 mr-2" />
                        Add your first job
                    </Button>
                </div>
            ) : (
                <>
                    <KanbanFilters filters={filters} onChange={setFilters} columns={columns} view={view} onViewChange={(v) => { setView(v); if (v === 'kanban' && filters.columnId) setFilters({ ...filters, columnId: '' }); }} />
                </>
            )}
            {view === 'table' ? <JobTable jobs={filteredJobs} /> : view === 'grid' ? <JobGrid jobs={filteredJobs} /> : (<>
                <KanbanBoard filteredJobs={openJobs} />
                <ClosedLane jobs={closedJobs} />
            </>)}
            <AddStageDialog open={isColumnFormOpen} onOpenChange={setIsColumnFormOpen} />

        </div>
    );
}
export default memo(DashboardPage);
