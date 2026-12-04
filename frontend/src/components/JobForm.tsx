import { cn } from '@/lib/utils';
import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useForm, Controller, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { useJobs } from '../hooks/useJobs';
import { useResumes } from '../hooks/useResumes';
import { useColumns } from '../hooks/useColumns';
import { useHrContacts } from '../hooks/useHrContacts';
import { Button } from './ui/button';
import { Disclosure } from './ui/disclosure';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Select } from './ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, useDialogDirty } from './ui/dialog';
import AddStageDialog from './AddStageDialog';
import { HrContactRecord, Job } from '../types';
import { formatHrContactCompanyDisplay } from '../lib/hrContactDisplay';
import { filterHrDirectoryContacts } from '../lib/hrContactFilter';
import { JOB_SOURCE_OPTIONS } from '../lib/jobSources';
import { currencySymbol } from '../lib/money';
import { CLOSE_REASONS, getEditableOutcome } from '../lib/jobOutcome';
import { getOfferColumnIds } from '../lib/jobFilters';
import StageTimeline from './StageTimeline';
import { format } from 'date-fns';
import ReactMarkdown from './Markdown';
import { Check, Trash2, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Plus, X, Search } from 'lucide-react';
import { isValidPhoneInput, normalizePhoneDigits } from '../lib/phoneNormalize';
const optionalNumber = z.preprocess((val) => {
    if (val === undefined || val === null || val === '' || (typeof val === 'number' && isNaN(val))) {
        return undefined;
    }
    return val;
}, z.number().optional());
const hrContactSchema = z.object({
    hrContactId: z.string().optional(),
    name: z.string().optional(),
    phone: z
        .string()
        .optional()
        .refine((val) => isValidPhoneInput(val), {
            message: 'Phone number must be exactly 10 digits.',
        }),
    email: z.string().email().optional().or(z.literal('')),
});
const INTERVIEW_STAGE_STATUSES = [
    'Pending',
    'Scheduled',
    'Cleared',
    'Rejected',
    'Shortlisted',
    'Pending Results',
    'Abandoned by HR',
    'Back Off',
    'Budget Issue',
    'Notice Period Issue',
    'No Offer',
    'Position Closed',
    'Position On Hold',
    'Offer Received',
    'Offer Accepted',
    'Offer Declined',
] as const;
const interviewStageSchema = z.object({
    stageId: z.string(),
    stageName: z.string().optional(),
    status: z.enum(INTERVIEW_STAGE_STATUSES).default('Pending'),
    date: z.string().optional(),
    order: z.number(),
});
const jobSchema = z.object({
    companyName: z.string().min(1, 'Company name is required'),
    role: z.string().min(1, 'Role is required'),
    jobUrl: z.string().url().optional().or(z.literal('')),
    location: z.string().default(''),
    ctcMin: optionalNumber,
    expectedCtc: optionalNumber,
    ctcMax: optionalNumber,
    compensationFixed: optionalNumber,
    compensationVariables: optionalNumber,
    compensationRSU: optionalNumber,
    offeredCtc: optionalNumber,
    offeredCompensationFixed: optionalNumber,
    offeredCompensationVariables: optionalNumber,
    offeredCompensationRSU: optionalNumber,
    resumeVersion: z.string().optional(),
    notesMarkdown: z.string().optional(),
    appliedDate: z.string().min(1, 'Applied date is required'),
    nextActionDate: z.string().optional(),
    jobSource: z.enum(['linkedin', 'referral', 'recruiter', 'company_site', 'job_board', 'other']).or(z.literal('')).optional(),
    jobSourceOther: z.string().optional(),
    priority: z.enum(['high', 'medium', 'low']).or(z.literal('')).optional(),
    outcome: z.enum(['open', 'offer', 'accepted', 'closed']).default('open'),
    jobType: z.enum(['full_time', 'part_time', 'contract', 'internship']).or(z.literal('')).optional(),
    deadline: z.string().optional(),
    offerDeadline: z.string().optional(),
    currency: z.string().default('INR'),
    payPeriod: z.enum(['yearly', 'monthly']).default('yearly'),
    closeReason: z.string().optional(),
    interviewStages: z.array(interviewStageSchema).min(1, 'At least one interview stage is required'),
    hrContacts: z.array(hrContactSchema).default([]),
}).refine((data) => {
    if (data.ctcMin !== undefined && data.ctcMax !== undefined &&
        !isNaN(data.ctcMin) && !isNaN(data.ctcMax) &&
        data.ctcMin > 0 && data.ctcMax > 0) {
        return data.ctcMax > data.ctcMin;
    }
    return true;
}, {
    message: 'Invalid CTC range values',
    path: ['ctcMin'],
});
type JobFormData = z.infer<typeof jobSchema>;
interface JobFormProps {
    job?: Job;
    defaultColumnId?: string;
    onSuccess?: () => void;
    /** 'page' when the form lives on its own route (sticky footer sticks to the viewport instead of a dialog edge) */
    layout?: 'dialog' | 'page';
    onDirtyChange?: (dirty: boolean) => void;
}
export default function JobForm({ job, defaultColumnId, onSuccess, layout = 'dialog', onDirtyChange }: JobFormProps) {
    const { createJob, updateJob, deleteJob } = useJobs();
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isAddStageOpen, setIsAddStageOpen] = useState(false);
    const { resumes = [] } = useResumes();
    const { columns = [] } = useColumns();
    const { hrContacts = [], isLoading: hrDirectoryLoading } = useHrContacts();
    const queryClient = useQueryClient();
    const [hrSearch, setHrSearch] = useState('');
    const [hrOpen, setHrOpen] = useState(false);
    const appliedColumn = columns.find((col) => col.title.toLowerCase() === 'applied');
    const defaultAppliedColumnId = defaultColumnId || appliedColumn?._id || '';
    const sortedColumns = [...columns].sort((a, b) => a.order - b.order);
    const getDefaultInterviewStages = () => {
        if (job?.interviewStages && job.interviewStages.length > 0) {
            return job.interviewStages.map(stage => ({
                stageId: stage.stageId,
                stageName: stage.stageName || columns.find(c => c._id === stage.stageId)?.title || '',
                status: stage.status,
                date: stage.date ? format(new Date(stage.date), 'yyyy-MM-dd') : '',
                order: stage.order,
            }));
        }
        const appliedCol = columns.find(c => c.title.toLowerCase() === 'applied') || columns[0];
        if (appliedCol) {
            return [{
                    stageId: defaultColumnId || appliedCol._id,
                    stageName: appliedCol.title,
                    status: 'Pending' as const,
                    date: format(new Date(), 'yyyy-MM-dd'),
                    order: 0,
                }];
        }
        return [];
    };
    const { register, handleSubmit, control, trigger, setValue, reset, getValues, formState: { errors, isSubmitting, isDirty }, } = useForm<z.input<typeof jobSchema>, unknown, JobFormData>({
        resolver: zodResolver(jobSchema),
        defaultValues: job
            ? {
                companyName: job.companyName,
                role: job.role,
                jobUrl: job.jobUrl || '',
                location: job.location || '',
                ctcMin: job.ctcMin,
                expectedCtc: job.expectedCtc ?? undefined,
                ctcMax: job.ctcMax,
                compensationFixed: job.compensationFixed,
                compensationVariables: job.compensationVariables,
                compensationRSU: job.compensationRSU,
                offeredCtc: job.offeredCtc,
                offeredCompensationFixed: job.offeredCompensationFixed,
                offeredCompensationVariables: job.offeredCompensationVariables,
                offeredCompensationRSU: job.offeredCompensationRSU,
                resumeVersion: job.resumeVersion || '',
                notesMarkdown: job.notesMarkdown || '',
                appliedDate: job.appliedDate
                    ? format(new Date(job.appliedDate), 'yyyy-MM-dd')
                    : '',
                nextActionDate: job.nextActionDate
                    ? format(new Date(job.nextActionDate), 'yyyy-MM-dd')
                    : '',
                jobSource: job.jobSource,
                jobSourceOther: job.jobSourceOther ?? '',
                priority: job.priority ?? '',
                jobType: job.jobType ?? '',
                deadline: job.deadline ? format(new Date(job.deadline), 'yyyy-MM-dd') : '',
                offerDeadline: job.offerDeadline ? format(new Date(job.offerDeadline), 'yyyy-MM-dd') : '',
                currency: job.currency ?? 'INR',
                payPeriod: job.payPeriod ?? 'yearly',
                outcome: getEditableOutcome(job, getOfferColumnIds(columns)).outcome,
                closeReason: getEditableOutcome(job, getOfferColumnIds(columns)).closeReason,
                interviewStages: getDefaultInterviewStages(),
                hrContacts: job.hrContacts || [],
            }
            : {
                interviewStages: getDefaultInterviewStages(),
                hrContacts: [],
                appliedDate: format(new Date(), 'yyyy-MM-dd'),
                outcome: 'open' as const,
                currency: 'INR',
                payPeriod: 'yearly' as const,
            },
    });
    const { fields: hrContactFields, append: appendHRContact, remove: removeHRContact } = useFieldArray({
        control,
        name: 'hrContacts',
    });
    const { fields: interviewStageFields, append: appendStage, remove: removeStage, move: moveStage } = useFieldArray({
        control,
        name: 'interviewStages',
    });
    const sourceValue = useWatch({ control, name: 'jobSource' });
    const typedCompany = useWatch({ control, name: 'companyName' });
    const typedRole = useWatch({ control, name: 'role' });
    // Creating: only warn once something meaningful is typed (defaults and hidden fields don't count)
    const formDirty = job ? isDirty : !!(typedCompany?.trim() || typedRole?.trim());
    useDialogDirty(formDirty);
    useEffect(() => { onDirtyChange?.(formDirty); }, [formDirty, onDirtyChange]);
    const notesValue = useWatch({ control, name: 'notesMarkdown' });
    const outcomeValue = useWatch({ control, name: 'outcome' });
    const currencyCode = useWatch({ control, name: 'currency' }) ?? 'INR';
    const sym = currencySymbol(currencyCode);
    const filteredDirectory = filterHrDirectoryContacts(hrContacts, hrSearch);
    const addFromDirectory = (c: HrContactRecord) => {
        appendHRContact({ hrContactId: c._id, name: c.hrName ?? '', phone: normalizePhoneDigits(c.phone ?? '').slice(0, 10), email: c.email ?? '' });
        setHrSearch('');
        setHrOpen(false);
    };
    const interviewStages = useWatch({ control, name: 'interviewStages' }) || [];
    const appliedDateValue = useWatch({ control, name: 'appliedDate' });
    const [askedFixed, askedVar, askedRsu, offFixed, offVar, offRsu] = useWatch({ control, name: ['compensationFixed', 'compensationVariables', 'compensationRSU', 'offeredCompensationFixed', 'offeredCompensationVariables', 'offeredCompensationRSU'] });
    const isUpdatingRef = useRef(false);
    const appliedStageIndex = interviewStages.findIndex(s => s.stageName?.toLowerCase() === 'applied');
    const appliedStageDate = appliedStageIndex >= 0 ? interviewStages[appliedStageIndex]?.date : '';
    useEffect(() => {
        if (isUpdatingRef.current)
            return;
        if (appliedStageIndex >= 0 && appliedStageDate && appliedStageDate !== appliedDateValue) {
            isUpdatingRef.current = true;
            setValue('appliedDate', appliedStageDate);
            setTimeout(() => { isUpdatingRef.current = false; }, 0);
        }
    }, [appliedStageDate, appliedStageIndex, appliedDateValue, setValue]);
    useEffect(() => {
        if (isUpdatingRef.current)
            return;
        if (appliedStageIndex >= 0 && appliedDateValue && appliedDateValue !== appliedStageDate) {
            isUpdatingRef.current = true;
            setValue(`interviewStages.${appliedStageIndex}.date`, appliedDateValue);
            setTimeout(() => { isUpdatingRef.current = false; }, 0);
        }
    }, [appliedDateValue, appliedStageIndex, appliedStageDate, setValue]);
    const getFurthestStageId = () => {
        if (interviewStages.length === 0)
            return '';
        const sortedStages = [...interviewStages].sort((a, b) => a.order - b.order);
        return sortedStages[sortedStages.length - 1]?.stageId || '';
    };
    const currentColumnId = getFurthestStageId();
    const selectedColumn = columns.find((col) => col._id === currentColumnId);
    const isOfferStage = selectedColumn?.title === 'Offer';
    const handleAddStage = (stageId: string) => {
        const column = columns.find(c => c._id === stageId);
        if (!column)
            return;
        const exists = interviewStages.some(s => s.stageId === stageId);
        if (exists)
            return;
        const maxOrder = Math.max(...interviewStages.map(s => s.order), -1);
        appendStage({
            stageId,
            stageName: column.title,
            status: 'Pending',
            date: '',
            order: maxOrder + 1,
        });
    };
    const handleMoveUp = (index: number) => {
        if (index > 0) {
            moveStage(index, index - 1);
            const stages = [...interviewStages];
            stages.forEach((s, i) => setValue(`interviewStages.${i}.order`, i));
        }
    };
    const handleMoveDown = (index: number) => {
        if (index < interviewStages.length - 1) {
            moveStage(index, index + 1);
            const stages = [...interviewStages];
            stages.forEach((s, i) => setValue(`interviewStages.${i}.order`, i));
        }
    };
    // Adding a job walks through the sections one at a time; editing shows them all on one page.
    const wizard = true; // adding and editing use the same stepped form (editing arrives pre-filled)
    const [step, setStep] = useState(0);
    const showStep = (n: number) => !wizard || step === n;
    const isEdit = true;
    const steps = [
        { label: 'Basics', hint: 'Who is hiring, for what, and how you found it.' },
        { label: 'Stages', hint: 'Where this application starts and how it will progress.' },
        { label: 'Recruiter', hint: 'Who you are talking to. Pick a saved contact or add one.' },
        { label: 'Pay', hint: 'What you are asking for. Offer details come later.' },
        { label: 'More', hint: 'Dates, resume and notes.' },
    ];
    const safeNumber = (value: number | undefined | null): number | undefined => {
        if (value === undefined || value === null || (typeof value === 'number' && isNaN(value))) {
            return undefined;
        }
        if (typeof value === 'string' && value === '') {
            return undefined;
        }
        const num = Number(value);
        return isNaN(num) ? undefined : num;
    };
    const onSubmit = async (data: JobFormData, event?: React.BaseSyntheticEvent) => {
        const another = (event?.nativeEvent as SubmitEvent | undefined)?.submitter?.getAttribute('value') === 'another';
        const filteredHRContacts = (data.hrContacts || []).filter((contact) => contact.name || contact.phone || contact.email);
        const sortedStages = [...(data.interviewStages || [])].sort((a, b) => a.order - b.order);
        const columnId = sortedStages.length > 0 ? sortedStages[sortedStages.length - 1].stageId : '';
        if (!columnId) {
            toast.error('Please add at least one interview stage');
            return;
        }
        const processedStages = sortedStages.map((stage, index) => ({
            ...stage,
            order: index,
            date: stage.date || undefined,
        }));
        const jobData = {
            ...data,
            columnId,
            interviewStages: processedStages,
            jobUrl: data.jobUrl || undefined,
            ctcMin: safeNumber(data.ctcMin),
            expectedCtc: safeNumber(data.expectedCtc) ?? null,
            ctcMax: safeNumber(data.ctcMax),
            compensationFixed: safeNumber(data.compensationFixed),
            compensationVariables: safeNumber(data.compensationVariables),
            compensationRSU: safeNumber(data.compensationRSU),
            offeredCtc: safeNumber(data.offeredCtc),
            offeredCompensationFixed: safeNumber(data.offeredCompensationFixed),
            offeredCompensationVariables: safeNumber(data.offeredCompensationVariables),
            offeredCompensationRSU: safeNumber(data.offeredCompensationRSU),
            appliedDate: data.appliedDate ? new Date(data.appliedDate).toISOString() : undefined,
            nextActionDate: data.nextActionDate ? new Date(data.nextActionDate).toISOString() : undefined,
            jobSource: data.jobSource || undefined,
            jobSourceOther: data.jobSource === 'other' ? (data.jobSourceOther?.trim() ?? '') : '',
            priority: data.priority ?? '',
            outcome: data.outcome,
            jobType: data.jobType ?? '',
            deadline: data.deadline ? new Date(data.deadline).toISOString() : null,
            offerDeadline: data.offerDeadline ? new Date(data.offerDeadline).toISOString() : null,
            currency: data.currency,
            payPeriod: data.payPeriod,
            closeReason: data.outcome === 'closed' ? (data.closeReason || 'Other') : null,
            hrContacts: filteredHRContacts,
        };
        try {
            if (job?._id) {
                updateJob({ id: job._id, ...jobData }, {
                    onSuccess: () => {
                        onSuccess?.();
                    },
                    onError: (error: any) => {
                        const errorMessage = error?.response?.data?.message ?? error?.message ?? 'An unexpected error occurred';
                        toast.error('Failed to update job', {
                            description: errorMessage,
                        });
                    },
                });
            }
            else {
                createJob(jobData, {
                    onSuccess: () => {
                        if (another) {
                            // keep the date and column, clear the rest for the next application
                            const keep = getValues('appliedDate');
                            reset({ ...getValues(), companyName: '', role: '', jobUrl: '', location: '', jobSource: undefined, nextActionDate: '', appliedDate: keep });
                            requestAnimationFrame(() => document.getElementById('companyName')?.focus());
                            return;
                        }
                        onSuccess?.();
                    },
                    onError: (error: any) => {
                        const errorMessage = error?.response?.data?.message ?? error?.message ?? 'An unexpected error occurred';
                        toast.error('Failed to create job', {
                            description: errorMessage,
                        });
                    },
                });
            }
        }
        catch (error: any) {
            const errorMessage = error?.response?.data?.message ?? error?.message ?? 'An unexpected error occurred';
            toast.error('Failed to submit job', {
                description: errorMessage,
            });
        }
    };
    const lastStep = steps.length - 1;
    // A problem on a step you are not looking at: jump there and say what it is
    const stepOfField = (name: string) => ['companyName', 'role', 'jobUrl', 'location', 'jobType', 'jobSource', 'jobSourceOther'].includes(name) ? 0
        : name === 'interviewStages' ? 1 : name === 'hrContacts' ? 2
        : /ctc|compensation|offered|payPeriod/i.test(name) ? 3 : 4;
    const onInvalid = (errs: Record<string, { message?: string } | undefined>) => {
        const [name, err] = Object.entries(errs)[0] ?? [];
        if (!name) return;
        if (wizard) setStep(stepOfField(name));
        toast.error('Please fix this before saving', { description: err?.message ?? `Check the ${name} field` });
    };
    const goNext = async () => {
        // the first step needs a company and a role before moving on
        if (step === 0 && !(await trigger(['companyName', 'role']))) return;
        setStep((n) => Math.min(lastStep, n + 1));
    };
    return (<>
    <form onSubmit={(e) => { if (!job && step < lastStep) { e.preventDefault(); void goNext(); return; } void handleSubmit(onSubmit, onInvalid)(e); }} className="flex flex-1 flex-col gap-6">
      {wizard && (<ol className="flex items-center" aria-label={job ? 'Edit job steps' : 'Add job steps'}>
          {steps.map((st, i) => (<li key={st.label} className={cn('flex items-center', i < lastStep && 'flex-1')}>
              <button type="button" onClick={() => { if (job || i <= step) setStep(i); }} aria-current={i === step ? 'step' : undefined} disabled={!job && i > step}
                className="group flex items-center gap-2 disabled:cursor-default">
                <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors', i < step ? 'border-teal-600 bg-teal-600 text-white' : i === step ? 'border-teal-600 text-teal-700 dark:text-teal-300' : 'border-slate-300 text-slate-400 dark:border-slate-600')}>{i < step ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}</span>
                <span className={cn('hidden text-sm font-medium', i === step && 'inline', i === step ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400')}>{st.label}</span>
              </button>
              {i < lastStep && <span className={cn('mx-3 h-px flex-1', i < step ? 'bg-teal-600' : 'bg-slate-200 dark:bg-slate-700')} aria-hidden />}
            </li>))}
        </ol>)}
      

      
      {showStep(0) && (<div className="space-y-4">{isEdit && (wizard ? <div><h3 className="text-lg font-semibold">{steps[0].label}</h3><p className="text-sm text-slate-500 dark:text-slate-400">{steps[0].hint}</p></div> : <h3 className="border-b pb-1.5 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{steps[0].label}</h3>)}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="companyName">Company Name *</Label>
          <Input id="companyName" {...register('companyName')} className={errors.companyName ? 'border-destructive' : ''}/>
          {errors.companyName && (<p className="text-sm text-destructive mt-1">
              {errors.companyName.message}
            </p>)}
        </div>
        <div>
          <Label htmlFor="role">Role *</Label>
          <Input id="role" {...register('role')} className={errors.role ? 'border-destructive' : ''}/>
          {errors.role && (<p className="text-sm text-destructive mt-1">{errors.role.message}</p>)}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="jobUrl">Job URL</Label>
          <Input id="jobUrl" {...register('jobUrl')} type="url"/>
        </div>
        <div>
          <Label htmlFor="location">Location</Label>
          <Input id="location" {...register('location')} className={errors.location ? 'border-destructive' : ''} placeholder="e.g., San Francisco, CA or Remote"/>
          {errors.location && (<p className="text-sm text-destructive mt-1">
              {errors.location.message}
            </p>)}
        </div>
      </div>


          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

          <div>
            <Label htmlFor="jobType">Job type</Label>
            <Select id="jobType" {...register('jobType')}>
              <option value="">Not specified</option>
              <option value="full_time">Full-time</option>
              <option value="part_time">Part-time</option>
              <option value="contract">Contract</option>
              <option value="internship">Internship</option>
            </Select>
          </div>

          <div>
            <Label htmlFor="jobSource">Job Source</Label>
            <Select id="jobSource" {...register('jobSource')}>
              <option value="">Not specified</option>
              {JOB_SOURCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </Select>
            {sourceValue === 'other' && (<Input id="jobSourceOther" {...register('jobSourceOther')} placeholder="Where did you find it? e.g. Telegram group, college portal" maxLength={80} className="mt-2" aria-label="Other job source" autoComplete="off"/>)}
          </div>
          </div>
        </div>)}

      
      {showStep(1) && (<div className={cn(!wizard && "border-t pt-5", "space-y-4")}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">Interview Stages</h3>
              <p className="text-sm text-muted-foreground">Track your interview progression. Drag to reorder.</p>
            </div>
          </div>

          
          <div className="flex items-stretch gap-2">
            <Select className="flex-1" onChange={(e) => {
                if (e.target.value) {
                    handleAddStage(e.target.value);
                    e.target.value = '';
                }
            }}>
              <option value="">+ Add interview stage...</option>
              {sortedColumns
                .filter(col => !interviewStages.some(s => s.stageId === col._id))
                .map(col => (<option key={col._id} value={col._id}>{col.title}</option>))}
            </Select>
            <Button type="button" variant="outline" onClick={() => setIsAddStageOpen(true)} className="shrink-0 h-[44px] w-[44px] p-0">
              <Plus className="w-5 h-5"/>
            </Button>
          </div>

          
          {interviewStageFields.length === 0 ? (<p className="text-sm text-muted-foreground text-center py-8">No interview stages added yet.</p>) : (<div className="space-y-3">
              {interviewStageFields.map((field, index) => {
                    const column = columns.find(c => c._id === field.stageId);
                    const isAppliedStage = field.stageName?.toLowerCase() === 'applied';
                    return (<div key={field.id} className="rounded-lg bg-muted/30 p-3" style={{ borderLeftWidth: 4, borderLeftColor: column?.color || '#14b8a6' }}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="rounded-md px-2.5 py-1 text-sm font-medium text-white" style={{ backgroundColor: column?.color || '#14b8a6' }}>
                          {field.stageName || column?.title || 'Unknown'}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">Step {index + 1}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {!isAppliedStage && (<>
                          <button type="button" aria-label="Move stage up" onClick={() => handleMoveUp(index)} disabled={index === 0 || interviewStageFields[index - 1]?.stageName?.toLowerCase() === 'applied'} className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800">
                            <ChevronUp className="h-4 w-4"/>
                          </button>
                          <button type="button" aria-label="Move stage down" onClick={() => handleMoveDown(index)} disabled={index === interviewStageFields.length - 1} className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800">
                            <ChevronDown className="h-4 w-4"/>
                          </button>
                        </>)}
                        {!isAppliedStage && (                        <button type="button" aria-label="Remove stage" onClick={() => removeStage(index)} disabled={interviewStageFields.length === 1} className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-300 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-35 dark:border-red-500/50 dark:text-red-400 dark:hover:bg-red-950/30">
                          <X className="h-4 w-4"/>
                        </button>)}
                      </div>
                    </div>
                    <input type="hidden" {...register(`interviewStages.${index}.stageId`)}/>
                    <input type="hidden" {...register(`interviewStages.${index}.stageName`)}/>
                    <input type="hidden" {...register(`interviewStages.${index}.order`)} value={index}/>
                  </div>);
                })}
            </div>)}

          {errors.interviewStages && (<p className="text-sm text-destructive">
              {errors.interviewStages.message || 'At least one interview stage is required'}
            </p>)}
        </div>)}

      
      {showStep(2) && (<div className={cn(!wizard && "border-t pt-5", "space-y-4")}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">HR/Recruiter Contacts</h3>
              <p className="text-sm text-muted-foreground">
                Search saved contacts from{' '}
                <Link to="/dashboard/hr-contacts" className="text-teal-600 dark:text-teal-400 underline-offset-2 hover:underline">
                  HR Contacts
                </Link>{' '}
                to fill name, phone, and email, or type them manually.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={() => appendHRContact({ hrContactId: '', name: '', phone: '', email: '' })} className="gap-1">
              <Plus className="w-3 h-3"/>
              Add manually
            </Button>
          </div>
          <div className="space-y-1.5">
<div className="relative space-y-1.5">
                <Label className="text-sm">Add from saved contacts</Label>
                {hrDirectoryLoading ? (<p className="text-xs text-muted-foreground">Loading saved contacts…</p>) : hrContacts.length === 0 ? (<p className="text-xs text-muted-foreground">
                    No contacts in your directory yet. Add them under the HR Contacts tab, then search here.
                  </p>) : (<>
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none"/>
                      <Input type="search" autoComplete="off" placeholder="Search by company, name, phone, or email…" value={hrSearch} onFocus={() => setHrOpen(true)} onBlur={() => setHrOpen(false)} onChange={(e) => { setHrSearch(e.target.value); setHrOpen(true); }} className="pl-9 h-9 text-sm"/>
                    </div>
                    {hrOpen && (<div onMouseDown={(e) => e.preventDefault()} className="absolute inset-x-0 z-20 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
                    {filteredDirectory.length > 0 ? (<ul className="max-h-56 overflow-y-auto text-sm" role="listbox">
                        {filteredDirectory.map((c) => (<li key={c._id}>
                            <button type="button" role="option" className="w-full px-3 py-2.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => addFromDirectory(c)}>
                              <span className="font-medium text-slate-900 dark:text-slate-100">
                                {formatHrContactCompanyDisplay(c)}
                              </span>
                              <span className="text-slate-600 dark:text-slate-400">
                                {' '}
                                — {c.hrName?.trim() || '—'}
                              </span>
                              <span className="block text-xs text-muted-foreground mt-0.5 tabular-nums">
                                {c.phone?.trim() || '—'}
                                {c.email ? ` · ${c.email}` : ''}
                              </span>
                            </button>
                          </li>))}
                      </ul>) : hrSearch.trim() ? (<p className="px-3 py-3 text-xs text-muted-foreground">No matches. Try another search.</p>) : (<p className="px-3 py-3 text-xs text-muted-foreground">
                        Showing all {hrContacts.length} contact(s). Type to filter.
                      </p>)}
                    </div>)}
                  </>)}
              </div>
          </div>

          {hrContactFields.length === 0 && (<div className="text-center py-8 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg">
              <p className="text-muted-foreground">No HR contacts added yet</p>
              <p className="text-sm text-muted-foreground mt-1">Search a saved contact above, or add one manually</p>
            </div>)}
          {hrContactFields.map((field, index) => {
                return (<div key={field.id} className="space-y-3 border-b border-slate-100 pb-5 last:border-b-0 last:pb-0 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">HR #{index + 1}</span>
                <Button type="button" variant="ghost" size="sm" onClick={() => removeHRContact(index)} className="h-7 w-7 p-0 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20">
                  <X className="w-4 h-4"/>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <Label htmlFor={`hrContacts.${index}.name`}>Name</Label>
                  <Input id={`hrContacts.${index}.name`} {...register(`hrContacts.${index}.name`)} placeholder="HR Name"/>
                </div>
                <div>
                  <Label htmlFor={`hrContacts.${index}.phone`}>Phone</Label>
                  <Input id={`hrContacts.${index}.phone`} {...register(`hrContacts.${index}.phone`, { setValueAs: (v) => normalizePhoneDigits(String(v ?? '')).slice(0, 10) })} placeholder="9876543210" inputMode="numeric" maxLength={10}/>
                </div>
                <div>
                  <Label htmlFor={`hrContacts.${index}.email`}>Email</Label>
                  <Input id={`hrContacts.${index}.email`} {...register(`hrContacts.${index}.email`)} type="email" placeholder="hr@company.com"/>
                </div>
              </div>
            </div>);
            })}
        </div>)}

      
      {showStep(3) && (<div className={cn(!wizard && "border-t pt-5", "space-y-6")}>
          
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Asked Compensation</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="ctcMin">{`CTC Min (${sym})`}</Label>
                <Input id="ctcMin" {...register('ctcMin', { valueAsNumber: true })} type="number" min="0" step="1000"/>
              </div>
              <div>
                <Label htmlFor="ctcMax">{`CTC Max (${sym})`}</Label>
                <Input id="ctcMax" {...register('ctcMax', { valueAsNumber: true })} type="number" min="0" step="1000"/>
              </div>
              <div>
                <Label htmlFor="expectedCtc">{`Your expected CTC (${sym})`}</Label>
                <Input id="expectedCtc" {...register('expectedCtc', { valueAsNumber: true })} type="number" min="0" step="1000"/>
                <p className="text-xs text-muted-foreground mt-1">What you will ask for; compared with the offer later</p>
              </div>
            </div>

            
            <Disclosure title="Breakdown (fixed, variable, RSU)" defaultOpen={!!(askedFixed || askedVar || askedRsu)}>
              <div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="compensationFixed">{`Fixed (${sym})`}</Label>
                <Input id="compensationFixed" {...register('compensationFixed', { valueAsNumber: true })} type="number" min="0" step="1000"/>
              </div>
              <div>
                <Label htmlFor="compensationVariables">{`Variables/Bonus (${sym})`}</Label>
                <Input id="compensationVariables" {...register('compensationVariables', { valueAsNumber: true })} type="number" min="0" step="1000"/>
              </div>
              <div>
                <Label htmlFor="compensationRSU">{`RSU/Stocks (${sym})`}</Label>
                <Input id="compensationRSU" {...register('compensationRSU', { valueAsNumber: true })} type="number" min="0" step="1000"/>
              </div>
            </div>
              </div>
            </Disclosure>
          </div>

          
          {isOfferStage && (<div className="space-y-4">
              <h3 className="text-lg font-semibold">Offered Compensation</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="offeredCtc">{`Offered CTC (${sym})`}</Label>
                  <Input id="offeredCtc" {...register('offeredCtc', { valueAsNumber: true })} type="number" min="0" step="1000"/>
                </div>
                <div>
                  <Label htmlFor="offerDeadline">Offer expires on</Label>
                  <Input id="offerDeadline" {...register('offerDeadline')} type="date"/>
                  <p className="text-xs text-muted-foreground mt-1">Shows a countdown on the card</p>
                </div>
              </div>
              <Disclosure title="Offer breakdown (fixed, variable, RSU)" defaultOpen={!!(offFixed || offVar || offRsu)}>
                <div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="offeredCompensationFixed">{`Offered Fixed (${sym})`}</Label>
                  <Input id="offeredCompensationFixed" {...register('offeredCompensationFixed', { valueAsNumber: true })} type="number" min="0" step="1000"/>
                </div>
                <div>
                  <Label htmlFor="offeredCompensationVariables">{`Offered Variables/Bonus (${sym})`}</Label>
                  <Input id="offeredCompensationVariables" {...register('offeredCompensationVariables', { valueAsNumber: true })} type="number" min="0" step="1000"/>
                </div>
                <div>
                  <Label htmlFor="offeredCompensationRSU">{`Offered RSU/Stocks (${sym})`}</Label>
                  <Input id="offeredCompensationRSU" {...register('offeredCompensationRSU', { valueAsNumber: true })} type="number" min="0" step="1000"/>
                </div>
              </div>
                </div>
              </Disclosure>
            </div>)}
        </div>)}

      
      {showStep(4) && (<div className="space-y-4 overflow-hidden">{isEdit && (wizard ? <div><h3 className="text-lg font-semibold">{steps[4].label}</h3><p className="text-sm text-slate-500 dark:text-slate-400">{steps[4].hint}</p></div> : <h3 className="border-b pb-1.5 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{steps[4].label}</h3>)}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="min-w-0">
              <Label htmlFor="resumeVersion">Resume Version</Label>
              <Select id="resumeVersion" {...register('resumeVersion')}>
                <option value="">None</option>
                {resumes.map((resume) => (<option key={resume._id} value={resume._id}>
                    {resume.name}
                  </option>))}
              </Select>
            </div>
            <div className="min-w-0">
              <Label htmlFor="appliedDate">Applied Date *</Label>
              <Input id="appliedDate" {...register('appliedDate')} type="date" className={errors.appliedDate ? 'border-destructive' : ''}/>
              {errors.appliedDate && (<p className="text-sm text-destructive mt-1">
                  {errors.appliedDate.message}
                </p>)}
            </div>
            <div className="min-w-0">
              <Label htmlFor="deadline">Application deadline</Label>
              <Input id="deadline" {...register('deadline')} type="date"/>
              <p className="text-xs text-muted-foreground mt-1">Last day to apply</p>
            </div>
            <div className="min-w-0">
              <Label htmlFor="nextActionDate">Next Action Date</Label>
              <Input id="nextActionDate" {...register('nextActionDate')} type="date"/>
              <p className="text-xs text-muted-foreground mt-1">When to follow up with the recruiter</p>
            </div>
          </div>

          {job && job.stageHistory && job.stageHistory.length > 1 && (
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30">
              <p className="text-sm font-medium mb-2">Stage Timeline</p>
              <StageTimeline job={job} />
            </div>
          )}

          
          <div className="space-y-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
            <div>
              <Label htmlFor="outcome">Status</Label>
              <Select id="outcome" {...register('outcome')}>
                <option value="open">In progress</option>
                <option value="offer">Offer received</option>
                <option value="accepted">Offer accepted</option>
                <option value="closed">Closed (not moving forward)</option>
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">The stage says where you are; the status says how it ended up.</p>
            </div>
            {outcomeValue === 'closed' && (<div>
                <Label htmlFor="closeReason">Reason</Label>
                <Select id="closeReason" {...register('closeReason')}>
                  {CLOSE_REASONS.map((r) => (<option key={r} value={r}>{r}</option>))}
                </Select>
              </div>)}
          </div>

          <div>
            <Label htmlFor="notesMarkdown">Notes (Markdown)</Label>
            <Textarea id="notesMarkdown" {...register('notesMarkdown')} rows={6} className="font-mono text-sm"/>
            {notesValue && (<div className="mt-2 p-4 border rounded-md bg-muted/50">
                <p className="text-sm font-semibold mb-2">Preview:</p>
                <div className="prose prose-sm max-w-none">
                  <ReactMarkdown>{notesValue}</ReactMarkdown>
                </div>
              </div>)}
          </div>
        </div>)}

      
      <DialogFooter className={cn("mt-auto flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-3", layout === 'page' && "bottom-0 sm:bottom-0 -mx-0 -mb-0 sm:-mx-0 sm:-mb-0 px-0 sm:px-0 bg-white dark:bg-slate-900 backdrop-blur-none")}>
        {job && (<Button type="button" variant="ghost" onClick={() => setIsDeleteDialogOpen(true)} className="gap-2 text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/30 sm:mr-auto">
            <Trash2 className="h-4 w-4"/>
            Delete job
          </Button>)}
        {wizard && step > 0 && <Button type="button" variant="outline" onClick={() => setStep((n) => n - 1)} className="gap-1"><ChevronLeft className="h-4 w-4" />Back</Button>}
        {step < lastStep && <Button type="button" variant={job ? 'outline' : 'default'} onClick={() => void goNext()} className={cn("gap-1", !job && "sm:ml-auto")}>Next<ChevronRight className="h-4 w-4" /></Button>}
        {(job || step === lastStep) && <Button type="submit" disabled={isSubmitting} className={cn(!(job && step < lastStep) && "sm:ml-auto")}>{job ? 'Save changes' : 'Create job'}</Button>}
      </DialogFooter>
    </form>

    
    {job && (<Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent onClose={() => setIsDeleteDialogOpen(false)}>
          <DialogHeader>
            <DialogTitle>Delete Job</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{job.companyName} - {job.role}"? This will also delete all related interviews. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => {
                if (!job?._id) {
                    toast.error('Invalid job data', {
                        description: 'Cannot delete job with missing information.',
                    });
                    return;
                }
                deleteJob(job._id, {
                    onSuccess: () => {
                        setIsDeleteDialogOpen(false);
                        onSuccess?.();
                    },
                    onError: (error: any) => {
                        const errorMessage = error?.response?.data?.message ?? error?.message ?? 'An unexpected error occurred';
                        toast.error('Failed to delete job', {
                            description: errorMessage,
                        });
                    },
                });
            }}>
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>)}

    
    <AddStageDialog open={isAddStageOpen} onOpenChange={setIsAddStageOpen}/>
    
    
  </>);
}
