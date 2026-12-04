export interface User {
    _id: string;
    username?: string;
    name: string;
    email?: string;
    avatar?: string;
    isGuest?: boolean;
}
export interface Column {
    _id: string;
    userId: string;
    title: string;
    order: number;
    color?: string;
    isOfferStage?: boolean;
    createdAt: string;
}
export interface StageHistory {
    columnId: string;
    columnTitle?: string;
    enteredDate: string;
}
export type InterviewStageStatus = 'Pending' | 'Scheduled' | 'Cleared' | 'Rejected' | 'Shortlisted' | 'Pending Results' | 'Abandoned by HR' | 'Back Off' | 'Budget Issue' | 'Notice Period Issue' | 'No Offer' | 'Position Closed' | 'Position On Hold' | 'Offer Received' | 'Offer Accepted' | 'Offer Declined';
export interface InterviewStage {
    stageId: string;
    stageName?: string;
    status: InterviewStageStatus;
    date?: string;
    order: number;
}
export interface HRContact {
    hrContactId?: string;
    name?: string;
    phone?: string;
    email?: string;
}
export type JobSource = 'linkedin' | 'referral' | 'recruiter' | 'company_site' | 'job_board' | 'other';
export type JobActivityType = 'note' | 'call' | 'email' | 'message' | 'other';
export interface JobActivity {
    _id: string;
    type: JobActivityType;
    note: string;
    at: string;
}
export interface Job {
    _id: string;
    userId: string;
    columnId: string;
    interviewStages?: InterviewStage[];
    companyName: string;
    role: string;
    jobUrl?: string;
    location: string;
    ctcMin?: number;
    ctcMax?: number;
    compensationFixed?: number;
    compensationVariables?: number;
    compensationRSU?: number;
    expectedCtc?: number | null;
    offeredCtc?: number;
    offeredCompensationFixed?: number;
    offeredCompensationVariables?: number;
    offeredCompensationRSU?: number;
    resumeVersion?: string;
    notesMarkdown?: string;
    appliedDate?: string;
    nextActionDate?: string;
    jobSource?: JobSource;
    jobSourceOther?: string;
    priority?: 'high' | 'medium' | 'low' | '';
    outcome?: 'open' | 'offer' | 'accepted' | 'closed';
    deadline?: string | null;
    offerDeadline?: string | null;
    jobType?: 'full_time' | 'part_time' | 'contract' | 'internship' | '' | null;
    currency?: string;
    payPeriod?: 'yearly' | 'monthly';
    activity?: JobActivity[];
    closeReason?: string | null;
    order?: number;
    stageHistory?: StageHistory[];
    hrContacts?: HRContact[];
    createdAt: string;
    updatedAt: string;
}
export type ContactLogType = 'call' | 'email' | 'message' | 'meeting' | 'note';
export interface ContactLogEntry {
    _id: string;
    type: ContactLogType;
    note: string;
    at: string;
}
export interface HrContactRecord {
    _id: string;
    userId: string;
    companyName?: string;
    /** the end client, when the contact is from a consultancy or payroll agency */
    intermediaryCompanyName?: string;
    companyType?: string;
    hrName?: string;
    phone?: string;
    phoneNormalized?: string;
    email?: string;
    noticePeriodLwdNote?: string;
    shareable?: boolean;
    lastContactedAt?: string;
    nextFollowUpAt?: string;
    log?: ContactLogEntry[];
    createdAt: string;
    updatedAt: string;
}
export interface HrContactBrief {
    _id: string;
    companyName?: string;
    hrName?: string;
    phone?: string;
    email?: string;
    noticePeriodLwdNote?: string;
}
export interface PublicHrContactRecord {
    companyName?: string;
    hrName?: string;
    phone?: string;
    email?: string;
    noticePeriodLwdNote?: string;
}
export type HrContactShareStatus =
    | { enabled: false }
    | { enabled: true; token: string; shareUrl: string };
export interface InterviewRound {
    _id: string;
    jobId: string;
    hrContactId?: string | HrContactBrief | null;
    stage: string;
    date: string;
    time?: string;
    endTime?: string;
    notesMarkdown?: string;
    interviewers?: string;
    meetingLink?: string;
    location?: string;
    prepChecklist?: Array<{ _id?: string; text: string; done: boolean }>;
    questions?: Array<{ _id?: string; question: string; answer?: string }>;
    status: 'pending' | 'completed' | 'cancelled';
    createdAt: string;
}
export interface ResumeVersion {
    _id: string;
    userId: string;
    name: string;
    fileUrl: string;
    size?: number;
    createdAt: string;
    updatedAt: string;
}
