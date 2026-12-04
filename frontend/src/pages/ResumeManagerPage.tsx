import { useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { Check, Download, Eye, FileText, Pencil, Trash2, Upload, X } from 'lucide-react';
import { useResumes } from '../hooks/useResumes';
import { useJobs } from '../hooks/useJobs';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../components/ui/dialog';
import { Skeleton } from '../components/ui/skeleton';
import { downloadResumeFile, viewResumeFile } from '../lib/openResumeFile';
import { buildResumePerformance } from '../lib/analytics';
import { getJobOutcome } from '../lib/jobOutcome';
import { cn } from '@/lib/utils';

const ACCEPTED = /\.(pdf|docx?)$/i;
const fileKind = (fileUrl: string) => (fileUrl.split('.').pop() ?? 'file').toUpperCase().slice(0, 4);
const formatSize = (bytes?: number) => (!bytes ? '' : bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

export default function ResumeManagerPage() {
    const { resumes, uploadResumeAsync, renameResume, deleteResume, isLoading, isUploading } = useResumes();
    const { jobs = [] } = useJobs();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [resumeToDelete, setResumeToDelete] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
    const [dragging, setDragging] = useState(false);

    const stats = useMemo(() => {
        const perf = new Map(buildResumePerformance(jobs, resumes).map((p) => [p.resumeId, p]));
        return new Map(resumes.map((r) => {
            const used = jobs.filter((j) => j.resumeVersion === r._id);
            const p = perf.get(r._id);
            return [r._id, { used, callbacks: p?.callbacks ?? 0, offers: used.filter((j) => ['offer', 'accepted'].includes(getJobOutcome(j).kind)).length }];
        }));
    }, [jobs, resumes]);
    const usage = (id: string) => stats.get(id)?.used.length ?? 0;

    const upload = async (file?: File) => {
        if (!file) return;
        if (!ACCEPTED.test(file.name)) { return; }
        try { await uploadResumeAsync(file); }
        finally { if (fileInputRef.current) fileInputRef.current.value = ''; }
    };
    const commitRename = () => {
        if (renaming && renaming.name.trim()) renameResume({ id: renaming.id, name: renaming.name.trim() });
        setRenaming(null);
    };

    if (isLoading) {
        return (<div className="space-y-6">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-24 w-full rounded-xl" />
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
        </div>);
    }

    return (<div className="space-y-6">
      <PageHeader title="Resumes" description="Keep one version per kind of role, then see which one gets callbacks." actions={<Button onClick={() => fileInputRef.current?.click()} disabled={isUploading} className="w-full sm:w-auto"><Upload className="mr-2 h-4 w-4" />{isUploading ? 'Uploading…' : 'Upload resume'}</Button>} />
      <input ref={fileInputRef} type="file" aria-label="Upload resume file" accept=".pdf,.doc,.docx" onChange={(e) => void upload(e.target.files?.[0])} className="hidden" />

      <div onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); void upload(e.dataTransfer.files?.[0]); }}
        className={cn('flex items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-4 text-sm transition-colors', dragging ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/30' : 'border-slate-300 text-slate-500 dark:border-slate-700 dark:text-slate-400')}>
        <Upload className="h-5 w-5" />
        <span>Drag a PDF or Word file here, or <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex min-h-[36px] items-center px-1 font-medium text-teal-600 hover:underline dark:text-teal-400">browse</button> (up to 10 MB)</span>
      </div>

      {resumes.length === 0 ? (<p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">No resumes yet. Upload one, then pick it on each application.</p>) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {resumes.map((resume) => {
            const isRenaming = renaming?.id === resume._id;
            return (<li key={resume._id} className="flex flex-col rounded-2xl border border-slate-200/70 bg-white p-5 transition-shadow hover:shadow-md dark:border-slate-800/70 dark:bg-slate-900">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300">
                  <FileText className="h-5 w-5" /><span className="mt-0.5 text-[11px] font-bold leading-none">{fileKind(resume.fileUrl)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  {isRenaming ? (<div className="flex items-center gap-1.5">
                      <Input autoFocus value={renaming.name} onChange={(e) => setRenaming({ id: resume._id, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setRenaming(null); }} className="h-9" aria-label="Resume name" />
                      <Button type="button" size="sm" variant="outline" className="h-9 w-9 shrink-0 p-0" onClick={commitRename} aria-label="Save name"><Check className="h-4 w-4" /></Button>
                      <Button type="button" size="sm" variant="ghost" className="h-9 w-9 shrink-0 p-0" onClick={() => setRenaming(null)} aria-label="Cancel rename"><X className="h-4 w-4" /></Button>
                    </div>) : (<h3 className="truncate text-base font-semibold leading-tight text-slate-900 dark:text-white" title={resume.name}>{resume.name}</h3>)}
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{format(new Date(resume.createdAt), 'MMM d, yyyy')}{formatSize(resume.size) && <> · {formatSize(resume.size)}</>}</p>
                </div>
              </div>

              <div className="flex-1" />

              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <Button variant="outline" size="sm" className="h-10 flex-1 gap-2" disabled={busyId === resume._id} onClick={async () => { setBusyId(resume._id); try { await viewResumeFile(resume._id); } finally { setBusyId(null); } }}><Eye className="h-4 w-4" />View</Button>
                <Button variant="ghost" size="sm" className="h-10 w-10 p-0" aria-label="Download" title="Download" disabled={busyId === resume._id} onClick={async () => { setBusyId(resume._id); try { await downloadResumeFile(resume._id, resume.name, resume.fileUrl); } finally { setBusyId(null); } }}><Download className="h-4 w-4" /></Button>
                <Button variant="ghost" size="sm" className="h-10 w-10 p-0" aria-label="Rename" title="Rename" onClick={() => setRenaming({ id: resume._id, name: resume.name })}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="sm" className="h-10 w-10 p-0 text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/30" aria-label="Delete" title="Delete" onClick={() => setResumeToDelete(resume._id)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </li>);
          })}
        </ul>)}

      <Dialog open={resumeToDelete !== null} onOpenChange={(open) => !open && setResumeToDelete(null)}>
        <DialogContent onClose={() => setResumeToDelete(null)}>
          <DialogHeader>
            <DialogTitle>Delete Resume</DialogTitle>
            <DialogDescription>
              {resumeToDelete && usage(resumeToDelete) > 0
                ? `This resume is attached to ${usage(resumeToDelete)} application${usage(resumeToDelete) === 1 ? '' : 's'}. They will lose their resume link. This cannot be undone.`
                : 'Are you sure you want to delete this resume? This action cannot be undone.'}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setResumeToDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => {
            if (resumeToDelete) {
                deleteResume(resumeToDelete);
                setResumeToDelete(null);
            }
        }}>
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>);
}
