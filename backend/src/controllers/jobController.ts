import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import Job from '../models/Job';
import Column from '../models/Column';
import InterviewRound from '../models/InterviewRound';
import { z } from 'zod';
import { isValidPhoneInput } from '../utils/phoneNormalize';
const hrContactSchema = z.object({
    hrContactId: z.string().optional(),
    name: z.string().optional(),
    phone: z
        .string()
        .optional()
        .refine((val) => isValidPhoneInput(val), {
            message: 'Phone number must be exactly 10 digits.',
        }),
    email: z.string().optional(),
});
const outcomeSchema = z.enum(['open', 'offer', 'accepted', 'closed']).optional();
const closeReasonSchema = z.string().nullable().optional();
const jobTypeSchema = z.enum(['full_time', 'part_time', 'contract', 'internship']).or(z.literal('')).nullable().optional();
const currencySchema = z.string().length(3).optional();
const payPeriodSchema = z.enum(['yearly', 'monthly']).optional();
const prioritySchema = z.enum(['high', 'medium', 'low']).or(z.literal('')).nullable().optional();
const jobSourceSchema = z.enum(['linkedin', 'referral', 'recruiter', 'company_site', 'job_board', 'other']).optional();
const interviewStageSchema = z.object({
    stageId: z.string(),
    stageName: z.string().optional(),
    status: z.enum([
        'Pending', 'Scheduled', 'Cleared', 'Rejected', 'Shortlisted',
        'Pending Results', 'Abandoned by HR', 'Back Off', 'Budget Issue',
        'Notice Period Issue', 'No Offer', 'Position Closed', 'Position On Hold',
        'Offer Received', 'Offer Accepted', 'Offer Declined'
    ]).default('Pending'),
    date: z.string().optional(),
    order: z.number(),
});
const createJobSchema = z.object({
    columnId: z.string(),
    interviewStages: z.array(interviewStageSchema).optional(),
    companyName: z.string().min(1),
    role: z.string().min(1),
    jobUrl: z.string().url().optional().or(z.literal('')),
    location: z.string().default(''),
    tags: z.array(z.string()).optional(),
    ctcMin: z.number().optional(),
    expectedCtc: z.number().nullable().optional(),
    ctcMax: z.number().optional(),
    compensationFixed: z.number().optional(),
    compensationVariables: z.number().optional(),
    compensationRSU: z.number().optional(),
    offeredCtc: z.number().optional(),
    offeredCompensationFixed: z.number().optional(),
    offeredCompensationVariables: z.number().optional(),
    offeredCompensationRSU: z.number().optional(),
    resumeVersion: z.string().optional(),
    notesMarkdown: z.string().optional(),
    appliedDate: z.string().optional(),
    nextActionDate: z.string().optional(),
    jobSource: jobSourceSchema,
    jobSourceOther: z.string().max(80).nullable().optional(),
    priority: prioritySchema,
    outcome: outcomeSchema,
    closeReason: closeReasonSchema,
    deadline: z.string().nullable().optional(),
    offerDeadline: z.string().nullable().optional(),
    jobType: jobTypeSchema,
    currency: currencySchema,
    payPeriod: payPeriodSchema,
    hrContacts: z.array(hrContactSchema).optional(),
});
const updateJobSchema = z.object({
    columnId: z.string().optional(),
    interviewStages: z.array(interviewStageSchema).optional(),
    companyName: z.string().min(1).optional(),
    role: z.string().min(1).optional(),
    jobUrl: z.string().url().optional().or(z.literal('')),
    location: z.string().optional(),
    tags: z.array(z.string()).optional(),
    ctcMin: z.number().optional(),
    expectedCtc: z.number().nullable().optional(),
    ctcMax: z.number().optional(),
    compensationFixed: z.number().optional(),
    compensationVariables: z.number().optional(),
    compensationRSU: z.number().optional(),
    offeredCtc: z.number().optional(),
    offeredCompensationFixed: z.number().optional(),
    offeredCompensationVariables: z.number().optional(),
    offeredCompensationRSU: z.number().optional(),
    resumeVersion: z.string().optional(),
    notesMarkdown: z.string().optional(),
    appliedDate: z.string().optional(),
    nextActionDate: z.string().optional(),
    jobSource: jobSourceSchema,
    jobSourceOther: z.string().max(80).nullable().optional(),
    priority: prioritySchema,
    outcome: outcomeSchema,
    closeReason: closeReasonSchema,
    deadline: z.string().nullable().optional(),
    offerDeadline: z.string().nullable().optional(),
    jobType: jobTypeSchema,
    currency: currencySchema,
    payPeriod: payPeriodSchema,
    hrContacts: z.array(hrContactSchema).optional(),
});
export const getJobs = async (req: AuthRequest, res: Response) => {
    try {
        // Picker search (fields are encrypted at rest, so match after decrypting)
        if (typeof req.query.q === 'string' || typeof req.query.id === 'string') {
            const q = String(req.query.q ?? '').trim().toLowerCase();
            const id = String(req.query.id ?? '');
            const rows = await Job.find({ userId: req.user._id }).select('-__v').sort({ updatedAt: -1 }).lean();
            const hits = rows.filter((j: any) => id
                ? String(j._id) === id
                : !q || [j.companyName, j.role, j.location].some((v) => typeof v === 'string' && v.toLowerCase().includes(q)));
            return res.json({ success: true, jobs: hits.slice(0, 15) });
        }
        const jobs = await Job.find({ userId: req.user._id })
            .select('-__v')
            .sort({ order: 1, updatedAt: -1 })
            .lean();
        res.json({ success: true, jobs });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};
export const createJob = async (req: AuthRequest, res: Response) => {
    try {
        const data = createJobSchema.parse(req.body);
        const column = await Column.findOne({ _id: data.columnId, userId: req.user._id });
        if (!column) {
            return res.status(404).json({ success: false, error: 'Column not found' });
        }
        const appliedDate = data.appliedDate ? new Date(data.appliedDate) : undefined;
        const isAppliedStage = column.title.toLowerCase() === 'applied';
        const initialStageDate = isAppliedStage && appliedDate ? appliedDate : new Date();
        const maxOrderJob = await Job.findOne({ columnId: data.columnId, userId: req.user._id })
            .sort({ order: -1 })
            .limit(1);
        const newOrder = maxOrderJob && maxOrderJob.order !== undefined ? (maxOrderJob.order + 1) : 0;
        const interviewStages = (data.interviewStages || []).map(stage => ({
            ...stage,
            date: stage.date ? new Date(stage.date) : undefined,
        }));
        const defaultInterviewStages = interviewStages.length > 0 ? interviewStages : [{
                stageId: data.columnId,
                stageName: column.title,
                status: 'Pending' as const,
                date: appliedDate || new Date(),
                order: 0,
            }];
        const job = await Job.create({
            userId: req.user._id,
            columnId: data.columnId,
            interviewStages: defaultInterviewStages,
            companyName: data.companyName,
            role: data.role,
            jobUrl: data.jobUrl || undefined,
            location: data.location,
            tags: data.tags || [],
            ctcMin: data.ctcMin,
            expectedCtc: data.expectedCtc ?? undefined,
            ctcMax: data.ctcMax,
            compensationFixed: data.compensationFixed,
            compensationVariables: data.compensationVariables,
            compensationRSU: data.compensationRSU,
            offeredCtc: data.offeredCtc,
            offeredCompensationFixed: data.offeredCompensationFixed,
            offeredCompensationVariables: data.offeredCompensationVariables,
            offeredCompensationRSU: data.offeredCompensationRSU,
            resumeVersion: data.resumeVersion,
            notesMarkdown: data.notesMarkdown,
            appliedDate: appliedDate,
            nextActionDate: data.nextActionDate ? new Date(data.nextActionDate) : undefined,
            jobSource: data.jobSource,
            jobSourceOther: data.jobSource === 'other' ? (data.jobSourceOther?.trim() || undefined) : undefined,
            priority: data.priority || undefined,
            outcome: data.outcome ?? 'open',
            deadline: data.deadline ? new Date(data.deadline) : undefined,
            offerDeadline: data.offerDeadline ? new Date(data.offerDeadline) : undefined,
            jobType: data.jobType || undefined,
            currency: data.currency ?? 'INR',
            payPeriod: data.payPeriod ?? 'yearly',
            closeReason: data.outcome === 'closed' ? (data.closeReason || undefined) : undefined,
            order: newOrder,
            stageHistory: [{
                    columnId: data.columnId,
                    columnTitle: column.title,
                    enteredDate: initialStageDate,
                }],
            hrContacts: data.hrContacts || [],
        });
        res.status(201).json({ success: true, job });
    }
    catch (error: any) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ success: false, error: error.issues });
        }
        res.status(500).json({ success: false, error: error.message });
    }
};
export const updateJob = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const data = updateJobSchema.parse(req.body);
        const job = await Job.findOne({ _id: id, userId: req.user._id });
        if (!job) {
            return res.status(404).json({ success: false, error: 'Job not found' });
        }
        const updateData: any = {};
        const clearPriority = 'priority' in data && !data.priority;
        Object.keys(data).forEach((key) => {
            if (key !== 'columnId') {
                updateData[key] = data[key as keyof typeof data];
            }
        });
        const newAppliedDate = data.appliedDate ? new Date(data.appliedDate) : undefined;
        if (newAppliedDate) {
            updateData.appliedDate = newAppliedDate;
        }
        if (data.nextActionDate !== undefined) {
            if (data.nextActionDate) {
                updateData.nextActionDate = new Date(data.nextActionDate);
            }
            else {
                updateData.nextActionDate = undefined;
            }
        }
        if (updateData.jobUrl === '') {
            updateData.jobUrl = undefined;
        }
        if (data.columnId && data.columnId !== job.columnId.toString()) {
            const column = await Column.findOne({ _id: data.columnId, userId: req.user._id });
            if (!column) {
                return res.status(404).json({ success: false, error: 'Column not found' });
            }
            updateData.columnId = data.columnId;
            const existingStageIndex = job.stageHistory.findIndex((stage) => stage.columnId.toString() === data.columnId);
            const stageHistory = [...(job.stageHistory || [])];
            const isAppliedStage = column.title.toLowerCase() === 'applied';
            const stageEntryDate = isAppliedStage && newAppliedDate ? newAppliedDate : new Date();
            if (existingStageIndex === -1) {
                stageHistory.push({
                    columnId: data.columnId as any,
                    columnTitle: column.title,
                    enteredDate: stageEntryDate,
                });
            }
            else {
                stageHistory[existingStageIndex] = {
                    ...stageHistory[existingStageIndex],
                    enteredDate: stageEntryDate,
                    columnTitle: column.title,
                };
            }
            updateData.stageHistory = stageHistory;
        }
        else if (newAppliedDate) {
            const currentColumn = await Column.findOne({ _id: job.columnId, userId: req.user._id });
            if (currentColumn && currentColumn.title.toLowerCase() === 'applied') {
                const stageHistory = [...(job.stageHistory || [])];
                const appliedStageIndex = stageHistory.findIndex((stage) => stage.columnId.toString() === job.columnId.toString());
                if (appliedStageIndex !== -1) {
                    stageHistory[appliedStageIndex] = {
                        ...stageHistory[appliedStageIndex],
                        enteredDate: newAppliedDate,
                    };
                    updateData.stageHistory = stageHistory;
                }
            }
        }
        if (clearPriority)
            updateData.priority = null;
        if ('jobType' in data && !data.jobType)
            updateData.jobType = null;
        if ('deadline' in data && !data.deadline)
            updateData.deadline = null;
        if ('offerDeadline' in data && !data.offerDeadline)
            updateData.offerDeadline = null;
        if ('expectedCtc' in data && data.expectedCtc == null)
            updateData.expectedCtc = null;
        if (data.outcome !== undefined && data.outcome !== 'closed')
            updateData.closeReason = null;
        const updatedJob = await Job.findOneAndUpdate({ _id: id, userId: req.user._id }, updateData, { new: true });
        if (data.outcome === 'closed') {
            // A closed application has no upcoming interviews.
            await InterviewRound.updateMany({ jobId: id, status: 'pending' }, { status: 'cancelled' });
        }
        res.json({ success: true, job: updatedJob });
    }
    catch (error: any) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ success: false, error: error.issues });
        }
        res.status(500).json({ success: false, error: error.message });
    }
};
export const deleteJob = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const job = await Job.findOne({ _id: id, userId: req.user._id });
        if (!job) {
            return res.status(404).json({ success: false, error: 'Job not found' });
        }
        const InterviewRound = (await import('../models/InterviewRound')).default;
        await InterviewRound.deleteMany({ jobId: id });
        await Job.findByIdAndDelete(id);
        res.json({ success: true, message: 'Job and all related interviews deleted' });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};
export const moveJob = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const { columnId } = req.body;
        const column = await Column.findOne({ _id: columnId, userId: req.user._id });
        if (!column) {
            return res.status(404).json({ success: false, error: 'Column not found' });
        }
        const job = await Job.findOne({ _id: id, userId: req.user._id });
        if (!job) {
            return res.status(404).json({ success: false, error: 'Job not found' });
        }
        const existingStageIndex = job.stageHistory.findIndex((stage) => stage.columnId.toString() === columnId);
        const stageHistory = [...(job.stageHistory || [])];
        const isAppliedStage = column.title.toLowerCase() === 'applied';
        const stageEntryDate = isAppliedStage && job.appliedDate ? job.appliedDate : new Date();
        if (existingStageIndex === -1) {
            stageHistory.push({
                columnId: columnId as any,
                columnTitle: column.title,
                enteredDate: stageEntryDate,
            });
        }
        else {
            stageHistory[existingStageIndex] = {
                ...stageHistory[existingStageIndex],
                enteredDate: stageEntryDate,
                columnTitle: column.title,
            };
        }
        const maxOrderJob = await Job.findOne({ columnId, userId: req.user._id })
            .sort({ order: -1 })
            .limit(1);
        const newOrder = maxOrderJob && maxOrderJob.order !== undefined ? (maxOrderJob.order + 1) : 0;
        const currentInterviewStages = job.interviewStages || [];
        const stageExists = currentInterviewStages.some(s => s.stageId.toString() === columnId);
        let interviewStages = currentInterviewStages;
        if (!stageExists) {
            const maxStageOrder = Math.max(...currentInterviewStages.map(s => s.order), -1);
            interviewStages = [...currentInterviewStages, {
                    stageId: columnId as any,
                    stageName: column.title,
                    status: 'Pending' as const,
                    date: new Date(),
                    order: maxStageOrder + 1,
                }];
        }
        // Moving a card is a statement about progress: offer stages mark an offer, any other stage reopens the job.
        const outcome = column.isOfferStage ? (job.outcome === 'accepted' ? 'accepted' : 'offer') : 'open';
        const updatedJob = await Job.findOneAndUpdate({ _id: id, userId: req.user._id }, { columnId, stageHistory, order: newOrder, interviewStages, outcome, closeReason: null }, { new: true });
        res.json({ success: true, job: updatedJob });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};
export const reorderJobs = async (req: AuthRequest, res: Response) => {
    try {
        const { jobIds } = req.body;
        if (!Array.isArray(jobIds) || jobIds.length === 0) {
            return res.status(400).json({ success: false, error: 'jobIds array is required' });
        }
        const jobs = await Job.find({ _id: { $in: jobIds }, userId: req.user._id });
        if (jobs.length !== jobIds.length) {
            return res.status(404).json({ success: false, error: 'Some jobs not found' });
        }
        const columnIds = [...new Set(jobs.map(job => job.columnId.toString()))];
        if (columnIds.length > 1) {
            return res.status(400).json({ success: false, error: 'All jobs must be in the same column' });
        }
        const updatePromises = jobIds.map((jobId: string, index: number) => Job.findOneAndUpdate({ _id: jobId, userId: req.user._id }, { order: index }, { new: true }));
        await Promise.all(updatePromises);
        res.json({ success: true });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};

const activitySchema = z.object({
    type: z.enum(['note', 'call', 'email', 'message', 'other']).default('note'),
    note: z.string().trim().min(1, 'Note is required').max(2000),
    nextActionDate: z.string().optional(),
});
export const addJobActivity = async (req: AuthRequest, res: Response) => {
    try {
        const data = activitySchema.parse(req.body);
        const job = await Job.findOne({ _id: req.params.id, userId: req.user._id });
        if (!job) {
            return res.status(404).json({ success: false, error: 'Job not found' });
        }
        job.activity.push({ type: data.type, note: data.note, at: new Date() });
        if (data.nextActionDate) {
            job.nextActionDate = new Date(data.nextActionDate);
        }
        await job.save();
        res.status(201).json({ success: true, job });
    }
    catch (error: any) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ success: false, error: error.issues });
        }
        res.status(500).json({ success: false, error: error.message });
    }
};
export const deleteJobActivity = async (req: AuthRequest, res: Response) => {
    try {
        const result = await Job.updateOne({ _id: req.params.id, userId: req.user._id }, { $pull: { activity: { _id: req.params.activityId } } });
        if (result.matchedCount === 0) {
            return res.status(404).json({ success: false, error: 'Job not found' });
        }
        const job = await Job.findOne({ _id: req.params.id, userId: req.user._id });
        res.json({ success: true, job });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};
