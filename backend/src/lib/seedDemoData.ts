import mongoose from 'mongoose';
import User from '../models/User';
import Column from '../models/Column';
import Job, { JobSource } from '../models/Job';
import InterviewRound from '../models/InterviewRound';
import HrContact from '../models/HrContact';
import ResumeVersion from '../models/ResumeVersion';
import HrContactShare from '../models/HrContactShare';
import { randomBytes } from 'crypto';
import { hashAuthCode } from './auth';

// ponytail: unusable placeholder — guest login uses /auth/guest only
const GUEST_AUTH_HASH = hashAuthCode('000000');

// ponytail: minimal valid PDF for resume preview/download in demo mode
const DEMO_PDF = Buffer.from(
    '%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R>>endobj\nxref\n0 4\n0000000000 65535 f\n0000000009 00000 n\n0000000052 00000 n\n0000000101 00000 n\ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n178\n%%EOF',
);

const LAKH = 100000;
const DEFAULT_COLUMNS = [
    { title: 'Applied', color: '#14b8a6' },
    { title: 'Recruiter Call', color: '#3b82f6' },
    { title: 'OA', color: '#8b5cf6' },
    { title: 'Phone Screen', color: '#ec4899' },
    { title: 'Onsite', color: '#f97316' },
    { title: 'Offer', color: '#22c55e', isOfferStage: true },
];

type DemoJob = {
    company: string;
    role: string;
    location: string;
    column: number;
    tags: string[];
    ctcMin: number;
    ctcMax: number;
    source: JobSource;
    offeredCtc?: number;
};

const DEMO_JOBS: DemoJob[] = [
    { company: 'Google', role: 'Software Engineer L4', location: 'Bangalore', column: 3, tags: ['faang', 'backend'], ctcMin: 45, ctcMax: 55, source: 'referral' },
    { company: 'Stripe', role: 'Backend Engineer', location: 'Remote', column: 2, tags: ['fintech', 'remote'], ctcMin: 40, ctcMax: 50, source: 'linkedin' },
    { company: 'Razorpay', role: 'SDE II', location: 'Bangalore', column: 4, tags: ['fintech', 'startup'], ctcMin: 35, ctcMax: 42, source: 'recruiter' },
    { company: 'Microsoft', role: 'SDE', location: 'Hyderabad', column: 1, tags: ['faang'], ctcMin: 38, ctcMax: 48, source: 'company_site' },
    { company: 'Flipkart', role: 'Senior SDE', location: 'Bangalore', column: 0, tags: ['ecommerce'], ctcMin: 32, ctcMax: 40, source: 'linkedin' },
    { company: 'Atlassian', role: 'Full Stack Engineer', location: 'Remote', column: 2, tags: ['saas', 'remote'], ctcMin: 35, ctcMax: 45, source: 'job_board' },
    { company: 'PhonePe', role: 'Backend Engineer', location: 'Bangalore', column: 0, tags: ['fintech'], ctcMin: 28, ctcMax: 35, source: 'linkedin' },
    { company: 'Uber', role: 'Software Engineer II', location: 'Bangalore', column: 3, tags: ['tech'], ctcMin: 40, ctcMax: 50, source: 'referral' },
    { company: 'Zerodha', role: 'Platform Engineer', location: 'Bangalore', column: 1, tags: ['fintech'], ctcMin: 30, ctcMax: 38, source: 'company_site' },
    { company: 'CRED', role: 'SDE', location: 'Bangalore', column: 5, tags: ['fintech', 'startup'], ctcMin: 35, ctcMax: 45, source: 'referral', offeredCtc: 42 },
    { company: 'Swiggy', role: 'Backend Engineer', location: 'Bangalore', column: 0, tags: ['ecommerce'], ctcMin: 25, ctcMax: 32, source: 'linkedin' },
    { company: 'Freshworks', role: 'Software Engineer', location: 'Chennai', column: 4, tags: ['saas'], ctcMin: 22, ctcMax: 30, source: 'job_board' },
];

const DEMO_HR_CONTACTS = [
    { companyName: 'Google', hrName: 'Sarah Johnson', phone: '+91 98765 43210', email: 'sarah.j@google.com', companyType: 'product_heavy_dsa' as const },
    { companyName: 'Razorpay', hrName: 'Anita Desai', phone: '+91 98765 43211', email: 'anita@razorpay.com', companyType: 'product_medium_dsa' as const },
    { companyName: 'TCS', hrName: 'Rajesh Kumar', phone: '+91 98765 43212', email: 'rajesh.k@tcs.com', companyType: 'service_based' as const },
    { companyName: 'Infosys', hrName: 'Meera Patel', phone: '+91 98765 43213', email: 'meera.p@infosys.com', companyType: 'service_high_ctc' as const },
    { companyName: 'Adecco', hrName: 'Vikram Singh', phone: '+91 98765 43214', email: 'vikram@adecco.com', companyType: 'hr_consultancy' as const },
    { companyName: 'TeamLease', hrName: 'Priya Nair', phone: '+91 98765 43215', email: 'priya@teamlease.com', companyType: 'third_party_payroll' as const },
];

function daysFromNow(days: number): Date {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d;
}

function daysAgo(days: number): Date {
    return daysFromNow(-days);
}

/**
 * Every demo visit gets its own private account with fresh sample data (nothing is shared between visitors).
 * Demo accounts and everything in them are deleted after 24 hours.
 */
export async function createDemoSession() {
    void purgeExpiredDemoAccounts().catch(() => undefined);
    const guest = await User.create({
        username: `guest_${randomBytes(5).toString('hex')}`,
        authCodeHash: GUEST_AUTH_HASH,
        name: 'Demo User',
        isGuest: true,
        onboardingComplete: true,
    });
    await seedDemoDataFor(guest._id);
    return guest;
}

/** Wipe a demo account's data and load the sample data again. */
export async function resetDemoData(userId: mongoose.Types.ObjectId) {
    const jobIds = await Job.find({ userId }).distinct('_id');
    await Promise.all([
        InterviewRound.deleteMany({ jobId: { $in: jobIds } }),
        Job.deleteMany({ userId }),
        Column.deleteMany({ userId }),
        HrContact.deleteMany({ userId }),
        HrContactShare.deleteMany({ userId }),
        ResumeVersion.deleteMany({ userId }),
    ]);
    await seedDemoDataFor(userId);
}

export async function purgeExpiredDemoAccounts(maxAgeMs = 24 * 60 * 60 * 1000) {
    const cutoff = new Date(Date.now() - maxAgeMs);
    const old = await User.find({ isGuest: true, createdAt: { $lt: cutoff } }).select('_id').lean();
    for (const { _id } of old) {
        const jobIds = await Job.find({ userId: _id }).distinct('_id');
        await Promise.all([
            InterviewRound.deleteMany({ jobId: { $in: jobIds } }),
            Job.deleteMany({ userId: _id }),
            Column.deleteMany({ userId: _id }),
            HrContact.deleteMany({ userId: _id }),
            HrContactShare.deleteMany({ userId: _id }),
            ResumeVersion.deleteMany({ userId: _id }),
        ]);
        await User.deleteOne({ _id });
    }
}

async function seedDemoDataFor(userId: mongoose.Types.ObjectId) {
    const columns = await Column.insertMany(
        DEFAULT_COLUMNS.map((col, i) => ({ userId, title: col.title, order: i, color: col.color, isOfferStage: 'isOfferStage' in col })),
    );

    const resumes = await ResumeVersion.insertMany([
        { userId, name: 'Resume — Backend Focus', fileUrl: '/demo/resume-backend.pdf', fileData: DEMO_PDF },
        { userId, name: 'Resume — Full Stack', fileUrl: '/demo/resume-fullstack.pdf', fileData: DEMO_PDF },
        { userId, name: 'Resume — Senior SDE', fileUrl: '/demo/resume-senior.pdf', fileData: DEMO_PDF },
    ]);
    // closed applications (rejection insights) and quiet ones ("waiting to hear back")
    const CLOSED: Record<number, string> = { 4: 'Rejected', 6: 'No response' };
    const QUIET: Record<number, number> = { 7: 10, 8: 14 };
    const monthDay = Math.max(0, new Date().getDate() - 1);
    const jobs: mongoose.Document[] = [];

    for (let i = 0; i < DEMO_JOBS.length; i++) {
        const def = DEMO_JOBS[i];
        const column = columns[def.column];
        // the last few were applied this month so the dashboard has recent activity
        const appliedDate = i >= 8 ? daysAgo(Math.min(i - 8, monthDay)) : daysAgo(30 - i * 2);
        const job = await Job.create({
            userId,
            columnId: column._id,
            companyName: def.company,
            role: def.role,
            location: def.location,
            tags: def.tags,
            // demo figures are written in lakhs; the app stores rupees
            ctcMin: def.ctcMin * LAKH,
            ctcMax: def.ctcMax * LAKH,
            compensationFixed: def.ctcMin ? Math.round(def.ctcMin * 0.8 * LAKH) : undefined,
            compensationVariables: def.ctcMin ? Math.round(def.ctcMin * 0.15 * LAKH) : undefined,
            compensationRSU: def.ctcMin ? Math.round(def.ctcMin * 0.05 * LAKH) : undefined,
            expectedCtc: def.ctcMax ? Math.round((def.ctcMax + 3) * LAKH) : undefined,
            offerDeadline: i === 9 ? daysFromNow(3) : i === 2 ? daysFromNow(9) : undefined,
            offeredCtc: def.offeredCtc ? def.offeredCtc * LAKH : undefined,
            offeredCompensationFixed: def.offeredCtc ? Math.round(def.offeredCtc * 0.8 * LAKH) : undefined,
            jobSource: def.source,
            resumeVersion: String(resumes[i % resumes.length]._id),
            ...(CLOSED[i] ? { outcome: 'closed', closeReason: CLOSED[i] } : {}),
            ...(i === 2 ? { outcome: 'offer', offeredCtc: 39 * LAKH, offeredCompensationFixed: Math.round(39 * 0.8 * LAKH) } : {}),
            appliedDate,
            nextActionDate: def.column < 5 && !CLOSED[i] ? daysFromNow(i % 5) : undefined,
            order: i,
            stageHistory: [{ columnId: columns[0]._id, columnTitle: 'Applied', enteredDate: appliedDate }],
            interviewStages: columns.slice(0, def.column + 1).map((col, idx) => ({
                stageId: col._id,
                stageName: col.title,
                status: idx < def.column ? 'Cleared' : idx === def.column ? 'Scheduled' : 'Pending',
                date: idx === def.column ? daysFromNow(2 + (i % 4)) : idx < def.column ? daysAgo(10 - idx) : undefined,
                order: idx,
            })),
        });
        if (QUIET[i]) {
            // backdate so it reads as quiet for a while (bypasses the auto timestamps)
            const then = daysAgo(QUIET[i]);
            await Job.collection.updateOne({ _id: job._id }, { $set: { createdAt: then, updatedAt: then } });
        }
        jobs.push(job);
    }

    const FOLLOW: Record<number, { next: number; last: number; note: string; type: string }> = {
        0: { next: 7, last: 2, note: 'Confirmed onsite loop; will share panel details', type: 'call' },
        1: { next: 0, last: 6, note: 'Asked for updated notice period and expected CTC', type: 'email' },
        2: { next: -2, last: 9, note: 'Shared resume; waiting on feedback', type: 'message' },
        3: { next: 5, last: 4, note: 'Intro call done, referred to hiring manager', type: 'call' },
    };
    const hrContacts = await HrContact.insertMany(
        DEMO_HR_CONTACTS.map((c, idx) => ({
            ...(FOLLOW[idx] ? { nextFollowUpAt: daysFromNow(FOLLOW[idx].next), lastContactedAt: daysAgo(FOLLOW[idx].last), log: [{ type: FOLLOW[idx].type, note: FOLLOW[idx].note, at: daysAgo(FOLLOW[idx].last) }] } : {}),
            userId,
            companyName: c.companyName,
            hrName: c.hrName,
            phone: c.phone,
            phoneNormalized: c.phone.replace(/\D/g, ''),
            email: c.email,
            companyType: c.companyType,
            shareable: true,
        })),
    );

    const interviewDefs = [
        { jobIdx: 0, stage: 'Phone Screen', days: 3, time: '10:00', status: 'pending' as const },
        { jobIdx: 0, stage: 'Onsite', days: 10, time: '14:00', status: 'pending' as const },
        { jobIdx: 2, stage: 'Onsite', days: 5, time: '11:00', status: 'pending' as const },
        { jobIdx: 3, stage: 'Recruiter Call', days: 1, time: '15:30', status: 'pending' as const },
        { jobIdx: 4, stage: 'OA', days: 7, time: '09:00', status: 'pending' as const },
        { jobIdx: 6, stage: 'Phone Screen', days: -2, time: '16:00', status: 'completed' as const },
        { jobIdx: 7, stage: 'Phone Screen', days: -5, time: '11:00', status: 'completed' as const },
        { jobIdx: 9, stage: 'Offer', days: -1, time: '12:00', status: 'completed' as const },
        { jobIdx: 2, stage: 'Phone Screen', days: -1, time: '10:00', status: 'pending' as const },
        { jobIdx: 5, stage: 'OA', days: -3, time: '15:00', status: 'pending' as const },
        { jobIdx: 1, stage: 'Recruiter Call', days: -2, time: '11:30', status: 'pending' as const },
        { jobIdx: 1, stage: 'OA', days: 4, time: '10:30', status: 'pending' as const },
        { jobIdx: 11, stage: 'Onsite', days: 8, time: '13:00', status: 'pending' as const },
    ];

    for (const def of interviewDefs) {
        const job = jobs[def.jobIdx] as InstanceType<typeof Job>;
        const hr = hrContacts[def.jobIdx % hrContacts.length];
        await InterviewRound.create({
            jobId: job._id,
            hrContactId: hr._id,
            stage: def.stage,
            date: daysFromNow(def.days),
            time: def.time,
            endTime: def.time.replace(/(\d+):/, (m, h) => `${Number(h) + 1}:`),
            status: def.status,
            notesMarkdown: def.status === 'completed' ? 'Went well — follow up in 2 days' : 'Prepare system design topics',
            interviewers: ['Priya Menon (EM)', 'Rahul Verma (Staff SDE)', 'Ananya Rao (Recruiter)'][def.jobIdx % 3],
            location: def.jobIdx % 3 === 0 ? 'Bangalore office' : 'Remote',
            meetingLink: def.jobIdx % 3 === 0 ? undefined : 'https://meet.google.com/abc-defg-hij',
            prepChecklist: def.status === 'pending'
                ? [{ text: 'Revise system design basics', done: true }, { text: 'Prepare 3 STAR stories', done: false }, { text: 'Research the team and product', done: false }]
                : [],
            questions: def.status === 'completed'
                ? [{ question: 'Design a rate limiter for an API', answer: 'Token bucket per user, Redis for shared state' }, { question: 'Explain how you would debug a slow query', answer: 'EXPLAIN, indexes, caching' }]
                : [],
        });
    }

    await HrContactShare.findOneAndUpdate(
        { userId },
        { token: randomBytes(16).toString('hex'), enabled: true },
        { upsert: true },
    );

}
