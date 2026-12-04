import { lazy, Suspense, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import JobForm from '../components/JobForm';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Skeleton } from '../components/ui/skeleton';
import { useJobs } from '../hooks/useJobs';

const BoardPage = lazy(() => import('./DashboardPage'));

/** Add / edit a job in a side drawer over the board. The URL stays shareable (/jobs/new, /jobs/:id/edit); closing goes back. */
export default function JobEditorPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { jobs = [], isLoading } = useJobs();
    const job = id ? jobs.find((j) => j._id === id) : undefined;
    const close = useCallback(() => {
        if (window.history.state && window.history.state.idx > 0) navigate(-1);
        else navigate('/dashboard/board', { replace: true });
    }, [navigate]);

    return (<>
      <Suspense fallback={null}><BoardPage /></Suspense>
      <Dialog open onOpenChange={(o) => { if (!o) close(); }} side="right">
        <DialogContent onClose={close}>
          <DialogHeader>
            <DialogTitle>{job ? `Edit ${job.companyName}` : id ? 'Edit job' : 'Add job'}</DialogTitle>
            <DialogDescription>{job ? 'Same steps as adding a job, pre-filled. Jump to any step, then save.' : id ? '' : 'Five short steps. Only company and role are required.'}</DialogDescription>
          </DialogHeader>
          <div className="mt-5 flex flex-1 flex-col">
            {id && isLoading ? <Skeleton className="h-96 w-full rounded-xl" />
              : id && !job ? (<div className="py-12 text-center">
                  <p className="text-lg font-semibold">Job not found</p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">It may have been deleted.</p>
                  <Button className="mt-4" variant="outline" onClick={close}>Close</Button>
                </div>)
              : <JobForm key={job?._id ?? 'new'} job={job} onSuccess={close} />}
          </div>
        </DialogContent>
      </Dialog>
    </>);
}
