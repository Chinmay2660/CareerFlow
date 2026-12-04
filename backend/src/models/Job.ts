import mongoose, { Schema, Document } from 'mongoose';
import { encryptionPlugin } from '../lib/fieldEncryption';
export interface IStageHistory {
    columnId: mongoose.Types.ObjectId;
    columnTitle?: string;
    enteredDate: Date;
}
export type JobSource = 'linkedin' | 'referral' | 'recruiter' | 'company_site' | 'job_board' | 'other';
export interface IHRContact {
    hrContactId?: mongoose.Types.ObjectId;
    name?: string;
    phone?: string;
    email?: string;
}
export type InterviewStageStatus = 'Pending' | 'Scheduled' | 'Cleared' | 'Rejected' | 'Shortlisted' | 'Pending Results' | 'Abandoned by HR' | 'Back Off' | 'Budget Issue' | 'Notice Period Issue' | 'No Offer' | 'Position Closed' | 'Position On Hold' | 'Offer Received' | 'Offer Accepted' | 'Offer Declined';
export interface IInterviewStage {
    stageId: mongoose.Types.ObjectId;
    stageName?: string;
    status: InterviewStageStatus;
    date?: Date;
    order: number;
}
export interface IJob extends Document {
    userId: mongoose.Types.ObjectId;
    columnId: mongoose.Types.ObjectId;
    interviewStages: IInterviewStage[];
    companyName: string;
    role: string;
    jobUrl?: string;
    location: string;
    tags: string[];
    ctcMin?: number;
    ctcMax?: number;
    compensationFixed?: number;
    compensationVariables?: number;
    compensationRSU?: number;
    expectedCtc?: number;
    offeredCtc?: number;
    offeredCompensationFixed?: number;
    offeredCompensationVariables?: number;
    offeredCompensationRSU?: number;
    resumeVersion?: string;
    notesMarkdown?: string;
    appliedDate?: Date;
    nextActionDate?: Date;
    jobSource?: JobSource;
    jobSourceOther?: string;
    priority?: 'high' | 'medium' | 'low';
    outcome: 'open' | 'offer' | 'accepted' | 'closed';
    deadline?: Date;
    offerDeadline?: Date;
    jobType?: 'full_time' | 'part_time' | 'contract' | 'internship';
    currency: string;
    payPeriod: 'yearly' | 'monthly';
    activity: Array<{ _id?: mongoose.Types.ObjectId; type: string; note: string; at: Date }>;
    closeReason?: string;
    order?: number;
    stageHistory: IStageHistory[];
    hrContacts: IHRContact[];
    createdAt: Date;
    updatedAt: Date;
}
const StageHistorySchema = new Schema<IStageHistory>({
    columnId: { type: Schema.Types.ObjectId, ref: 'Column', required: true },
    columnTitle: { type: String },
    enteredDate: { type: Date, required: true, default: Date.now },
}, { _id: false });
const HRContactSchema = new Schema<IHRContact>({
    hrContactId: { type: Schema.Types.ObjectId, ref: 'HrContact' },
    name: { type: String },
    phone: { type: String },
    email: { type: String },
}, { _id: false });
const InterviewStageSchema = new Schema<IInterviewStage>({
    stageId: { type: Schema.Types.ObjectId, ref: 'Column', required: true },
    stageName: { type: String },
    status: {
        type: String,
        enum: [
            'Pending', 'Scheduled', 'Cleared', 'Rejected', 'Shortlisted',
            'Pending Results', 'Abandoned by HR', 'Back Off', 'Budget Issue',
            'Notice Period Issue', 'No Offer', 'Position Closed', 'Position On Hold',
            'Offer Received', 'Offer Accepted', 'Offer Declined'
        ],
        default: 'Pending'
    },
    date: { type: Date },
    order: { type: Number, required: true },
}, { _id: false });
const ActivitySchema = new Schema({
    type: { type: String, enum: ['note', 'call', 'email', 'message', 'other'], default: 'note' },
    note: { type: String, required: true },
    at: { type: Date, default: Date.now },
});
const JobSchema = new Schema<IJob>({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    columnId: { type: Schema.Types.ObjectId, ref: 'Column', required: true },
    interviewStages: { type: [InterviewStageSchema], default: [] },
    companyName: { type: String, required: true },
    role: { type: String, required: true },
    jobUrl: { type: String },
    location: { type: String, default: '' },
    tags: { type: [String], default: [] },
    ctcMin: { type: Schema.Types.Mixed },
    expectedCtc: { type: Schema.Types.Mixed },
    ctcMax: { type: Schema.Types.Mixed },
    compensationFixed: { type: Schema.Types.Mixed },
    compensationVariables: { type: Schema.Types.Mixed },
    compensationRSU: { type: Schema.Types.Mixed },
    offeredCtc: { type: Schema.Types.Mixed },
    offeredCompensationFixed: { type: Schema.Types.Mixed },
    offeredCompensationVariables: { type: Schema.Types.Mixed },
    offeredCompensationRSU: { type: Schema.Types.Mixed },
    resumeVersion: { type: String },
    notesMarkdown: { type: String },
    appliedDate: { type: Date },
    nextActionDate: { type: Date },
    priority: { type: String, enum: ['high', 'medium', 'low'] },
    // Single answer to "where does this application stand?" (stage = column; outcome = what happened)
    outcome: { type: String, enum: ['open', 'offer', 'accepted', 'closed'], default: 'open' },
    closeReason: { type: String },
    deadline: { type: Date },
    offerDeadline: { type: Date },
    jobType: { type: String, enum: ['full_time', 'part_time', 'contract', 'internship'] },
    currency: { type: String, default: 'INR', maxlength: 3 },
    payPeriod: { type: String, enum: ['yearly', 'monthly'], default: 'yearly' },
    jobSource: {
        type: String,
        enum: ['linkedin', 'referral', 'recruiter', 'company_site', 'job_board', 'other'],
    },
    jobSourceOther: { type: String },
    order: { type: Number, default: 0 },
    stageHistory: { type: [StageHistorySchema], default: [] },
    hrContacts: { type: [HRContactSchema], default: [] },
    activity: { type: [ActivitySchema], default: [] },
}, { timestamps: true });
// Sensitive fields are stored encrypted (compensation fields are Mixed because they hold ciphertext).
encryptionPlugin(JobSchema, {
    fields: ['companyName', 'role', 'jobUrl', 'location', 'tags', 'ctcMin', 'ctcMax', 'expectedCtc', 'compensationFixed', 'compensationVariables',
        'compensationRSU', 'offeredCtc', 'offeredCompensationFixed', 'offeredCompensationVariables', 'offeredCompensationRSU',
        'notesMarkdown', 'closeReason', 'activity.note', 'hrContacts.name', 'hrContacts.phone', 'hrContacts.email'],
});
JobSchema.index({ userId: 1, columnId: 1 });
export default mongoose.model<IJob>('Job', JobSchema);
