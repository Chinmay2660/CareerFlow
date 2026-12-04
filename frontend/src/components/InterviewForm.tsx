import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useInterviews } from '../hooks/useInterviews';
import { useJobs } from '../hooks/useJobs';
import { useColumns } from '../hooks/useColumns';
import JobPicker from './JobPicker';
import InterviewPrep from './InterviewPrep';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { cn } from '@/lib/utils';
import { Label } from './ui/label';
import { Select } from './ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, useDialogDirty } from './ui/dialog';
import { InterviewRound } from '../types';
import { format } from 'date-fns';
import { Trash2, AlertCircle } from 'lucide-react';
function resolveHrContactIdValue(hr: InterviewRound['hrContactId']): string {
    if (!hr)
        return '';
    if (typeof hr === 'string')
        return hr;
    if (typeof hr === 'object' && hr !== null && '_id' in hr) {
        return String((hr as {
            _id: string;
        })._id);
    }
    return '';
}
/** The structured prep fields, trimmed; blanks are dropped. */
const extras = (d: { interviewers?: string; meetingLink?: string; location?: string; prepChecklist?: { text: string; done: boolean }[]; questions?: { question: string; answer?: string }[] }) => ({
    interviewers: d.interviewers?.trim() ?? '',
    meetingLink: d.meetingLink?.trim() ?? '',
    location: d.location?.trim() ?? '',
    prepChecklist: (d.prepChecklist ?? []).filter((p) => p.text.trim()).map((p) => ({ text: p.text.trim(), done: p.done })),
    questions: (d.questions ?? []).filter((q) => q.question.trim()).map((q) => ({ question: q.question.trim(), answer: q.answer?.trim() || undefined })),
});
const interviewSchema = z.object({
    jobId: z.string().min(1, 'Job is required'),
    hrContactId: z.string().optional(),
    stage: z.string().min(1, 'Stage is required'),
    date: z.string().optional(),
    time: z.string().min(1, 'From time is required'),
    endTime: z.string().min(1, 'To time is required'),
    status: z.enum(['pending', 'completed', 'cancelled']).optional(),
    notesMarkdown: z.string().optional(),
    interviewers: z.string().optional(),
    meetingLink: z.string().optional(),
    location: z.string().optional(),
    prepChecklist: z.array(z.object({ text: z.string(), done: z.boolean() })).optional(),
    questions: z.array(z.object({ question: z.string(), answer: z.string().optional() })).optional(),
}).refine((data) => {
    if (data.status === 'completed') {
        return (data.notesMarkdown && data.notesMarkdown.trim().length > 0) || (data.questions ?? []).some((q) => q.question.trim());
    }
    return true;
}, {
    message: 'Add notes or at least one question asked in this interview',
    path: ['notesMarkdown'],
});
type InterviewFormData = z.infer<typeof interviewSchema>;
interface InterviewFormProps {
    interview?: InterviewRound;
    defaultDate?: Date | null;
    defaultEndDate?: Date | null;
    defaultJobId?: string;
    onSuccess?: () => void;
}
export default function InterviewForm({ interview, defaultDate, defaultEndDate, defaultJobId, onSuccess, }: InterviewFormProps) {
    const { createInterviewAsync, updateInterviewAsync, deleteInterviewAsync } = useInterviews();
    const { jobs = [] } = useJobs();
    const { columns = [] } = useColumns();
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const { register, handleSubmit, control, formState: { errors, isSubmitting, isDirty }, } = useForm<InterviewFormData>({
        resolver: zodResolver(interviewSchema),
        defaultValues: interview
            ? {
                jobId: interview.jobId,
                hrContactId: resolveHrContactIdValue(interview.hrContactId),
                stage: interview.stage,
                date: interview.date.includes('T')
                    ? interview.date.split('T')[0]
                    : interview.date,
                time: interview.time || '09:00',
                endTime: interview.endTime || '10:00',
                status: interview.status,
                notesMarkdown: interview.notesMarkdown || '',
                interviewers: interview.interviewers || '',
                meetingLink: interview.meetingLink || '',
                location: interview.location || '',
                prepChecklist: (interview.prepChecklist ?? []).map((p) => ({ text: p.text, done: p.done })),
                questions: (interview.questions ?? []).map((q) => ({ question: q.question, answer: q.answer ?? '' })),
            }
            : defaultDate
                ? {
                    jobId: defaultJobId ?? '',
                    hrContactId: '',
                    date: format(defaultDate, 'yyyy-MM-dd'),
                    time: format(defaultDate, 'HH:mm'),
                    endTime: defaultEndDate ? format(defaultEndDate, 'HH:mm') : format(new Date(defaultDate.getTime() + 60 * 60 * 1000), 'HH:mm'),
                    status: 'pending',
                    notesMarkdown: '',
                    interviewers: '', meetingLink: '', location: '', prepChecklist: [], questions: [],
                }
                : {
                    jobId: defaultJobId ?? '',
                    hrContactId: '',
                    date: format(new Date(), 'yyyy-MM-dd'),
                    time: '09:00',
                    endTime: '10:00',
                    status: 'pending',
                    notesMarkdown: '',
                    interviewers: '', meetingLink: '', location: '', prepChecklist: [], questions: [],
                },
    });
    useDialogDirty(isDirty);
    const stage = useWatch({ control, name: 'stage' });
    const status = useWatch({ control, name: 'status' });
    const isRecruiterCall = stage?.toLowerCase().includes('recruiter') || stage?.toLowerCase().includes('call');
    const isCompleted = status === 'completed';
    const sortedColumns = [...columns].sort((a, b) => a.order - b.order);
    const onSubmit = async (data: InterviewFormData) => {
        setFormError(null);
        let dateStr: string;
        if (interview) {
            dateStr = data.date ?? (interview?.date?.split('T')[0] ?? interview?.date ?? '');
        }
        else {
            dateStr = data.date ?? (defaultDate ? format(defaultDate, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'));
        }
        try {
            if (interview?._id) {
                const updateData: any = {
                    stage: data.stage,
                    date: dateStr,
                    time: data.time ?? '09:00',
                    endTime: data.endTime ?? '10:00',
                    status: data.status ?? 'pending',
                    notesMarkdown: data.notesMarkdown || undefined,
                    ...extras(data),
                };
                await updateInterviewAsync({ id: interview._id, ...updateData });
            }
            else {
                if (!data.jobId) {
                    setFormError('Please select a job.');
                    return;
                }
                const interviewData: any = {
                    jobId: data.jobId,
                    stage: data.stage,
                    date: dateStr,
                    time: data.time ?? '09:00',
                    endTime: data.endTime ?? '10:00',
                    status: data.status ?? 'pending',
                    notesMarkdown: data.notesMarkdown || undefined,
                    ...extras(data),
                };
                await createInterviewAsync(interviewData);
            }
            onSuccess?.();
        }
        catch (error: any) {
            const errorMessage = error?.response?.data?.message ?? error?.message ?? 'An unexpected error occurred';
            setFormError(errorMessage);
        }
    };
    return (<form onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col gap-4" autoComplete="off">
      
      {formError && (<div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400">
          <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5"/>
          <p className="text-sm">{formError}</p>
        </div>)}
      
      <div className="space-y-2">
        <Label htmlFor="jobId">Job *</Label>
        <Controller control={control} name="jobId" render={({ field }) => <JobPicker id="jobId" value={field.value ?? ''} onChange={field.onChange} error={!!errors.jobId} />} />
        {errors.jobId && (<p className="text-sm text-destructive mt-1">{errors.jobId.message}</p>)}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="stage">Stage *</Label>
          <Select id="stage" {...register('stage')} className={errors.stage ? 'border-destructive' : ''}>
            <option value="">Select a stage</option>
            {sortedColumns.map((column) => (<option key={column._id} value={column.title}>
                {column.title}
              </option>))}
          </Select>
          {errors.stage && (<p className="text-sm text-destructive mt-1">{errors.stage.message}</p>)}
        </div>
        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select id="status" {...register('status')}>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div className="space-y-2">
        <Label htmlFor="date">Date *</Label>
        <Input id="date" {...register('date')} type="date" className={errors.date ? 'border-destructive' : ''}/>
        {errors.date && (<p className="text-sm text-destructive mt-1">{errors.date.message}</p>)}
      </div>
        <div className="space-y-2">
          <Label htmlFor="time">From Time *</Label>
          <Input id="time" {...register('time')} type="time" autoComplete="off" className={errors.time ? 'border-destructive' : ''}/>
          {errors.time && (<p className="text-sm text-destructive mt-1">{errors.time.message}</p>)}
        </div>
        <div className="space-y-2">
          <Label htmlFor="endTime">To Time *</Label>
          <Input id="endTime" {...register('endTime')} type="time" autoComplete="off" className={errors.endTime ? 'border-destructive' : ''}/>
          {errors.endTime && (<p className="text-sm text-destructive mt-1">{errors.endTime.message}</p>)}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="interviewers">Interviewer(s)</Label>
          <Input id="interviewers" {...register('interviewers')} placeholder="e.g. Priya (EM), Rahul (SDE)" autoComplete="off" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="location">Location</Label>
          <Input id="location" {...register('location')} placeholder="Office, city or “Remote”" autoComplete="off" />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="meetingLink">Meeting link</Label>
        <Input id="meetingLink" {...register('meetingLink')} type="url" inputMode="url" placeholder="https://meet.google.com/…" autoComplete="off" />
      </div>

      <InterviewPrep control={control as never} register={register as never} />

      <div className="space-y-2">
        <Label htmlFor="notesMarkdown" className="flex items-center gap-2">
          Notes / Questions Asked
          {isCompleted && <span className="text-red-500">*</span>}
        </Label>
        <Textarea id="notesMarkdown" {...register('notesMarkdown')} placeholder={isCompleted
            ? "Please enter the questions asked during this interview..."
            : "Add notes about the interview, questions asked, etc. (optional)"} rows={3} className={cn('resize-none', errors.notesMarkdown && 'border-destructive')}/>
        {errors.notesMarkdown && (<p className="text-sm text-destructive mt-1">{errors.notesMarkdown.message}</p>)}
        {isCompleted && !errors.notesMarkdown && (<p className="text-xs text-slate-500 dark:text-slate-400">
            Recording questions helps you prepare for similar interviews in the future.
          </p>)}
      </div>

      <DialogFooter className="mt-auto flex flex-col-reverse items-stretch justify-between gap-3 pt-4 sm:flex-row sm:items-center">
        {interview && (<>
            <Button type="button" variant="destructive" onClick={() => setIsDeleteDialogOpen(true)} className="gap-2 w-full sm:w-auto">
              <Trash2 className="h-4 w-4"/>
              Delete
            </Button>
            <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
              <DialogContent onClose={() => setIsDeleteDialogOpen(false)}>
                <DialogHeader>
                  <DialogTitle>Delete Interview</DialogTitle>
                  <DialogDescription>
                    Are you sure you want to delete this interview? This action cannot be undone.
                  </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 mt-4">
                  <Button type="button" variant="outline" onClick={() => setIsDeleteDialogOpen(false)} className="w-full sm:w-auto">
                    Cancel
                  </Button>
                  <Button type="button" variant="destructive" onClick={async () => {
                try {
                    if (!interview?._id || !interview?.jobId) {
                        toast.error('Invalid interview data', {
                            description: 'Cannot delete interview with missing information.',
                        });
                        return;
                    }
                    await deleteInterviewAsync({
                        id: interview._id,
                        jobId: interview.jobId,
                    });
                    setIsDeleteDialogOpen(false);
                    onSuccess?.();
                }
                catch (error: any) {
                    const errorMessage = error?.response?.data?.message ?? error?.message ?? 'An unexpected error occurred';
                    toast.error('Failed to delete interview', {
                        description: errorMessage,
                    });
                }
            }} className="w-full sm:w-auto">
                    Delete
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </>)}
        <Button type="submit" disabled={isSubmitting} className={interview ? "w-full sm:w-auto sm:ml-auto" : "w-full sm:w-auto ml-auto"}>
          {interview ? 'Update' : 'Create'} Interview
        </Button>
      </DialogFooter>
    </form>);
}
