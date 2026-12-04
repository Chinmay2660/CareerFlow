/**
 * One-off migration for the unified application status: derives `outcome` / `closeReason` from the legacy
 * per-stage statuses and the board column. Safe to re-run (only touches jobs with no explicit outcome).
 * Usage: npm run migrate:outcomes
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
dotenv.config();
import Job from '../src/models/Job';
import Column from '../src/models/Column';
import InterviewRound from '../src/models/InterviewRound';
import { assertEncryptionConfigured } from '../src/lib/fieldEncryption';

const CLOSED: Record<string, string> = {
    'Rejected': 'Rejected', 'Offer Declined': 'Offer declined', 'Position Closed': 'Position closed', 'No Offer': 'No offer',
    'Abandoned by HR': 'No response', 'Back Off': 'Withdrew', 'Budget Issue': 'Budget issue', 'Notice Period Issue': 'Notice period issue',
};

async function main() {
    assertEncryptionConfigured();
    await mongoose.connect(process.env.MONGODB_URI!);
    const columns: any[] = await Column.find({}).lean();
    const offerCols = new Set(columns.filter((c) => c.isOfferStage || String(c.title).trim().toLowerCase() === 'offer').map((c) => String(c._id)));
    const jobs: any[] = await Job.find({ outcome: { $exists: false } }).lean();
    const counts = { open: 0, offer: 0, accepted: 0, closed: 0, cancelledInterviews: 0 };
    for (const job of jobs) {
        const stages = [...(job.interviewStages ?? [])].sort((a: any, b: any) => a.order - b.order);
        const last = stages[stages.length - 1]?.status as string | undefined;
        let outcome: 'open' | 'offer' | 'accepted' | 'closed' = 'open';
        let closeReason: string | undefined;
        if (last && CLOSED[last]) { outcome = 'closed'; closeReason = CLOSED[last]; }
        else if (last === 'Offer Accepted') outcome = 'accepted';
        else if (last === 'Offer Received' || offerCols.has(String(job.columnId))) outcome = 'offer';
        await Job.updateOne({ _id: job._id }, { outcome, ...(closeReason ? { closeReason } : {}) });
        counts[outcome]++;
        if (outcome === 'closed') {
            const r = await InterviewRound.updateMany({ jobId: job._id, status: 'pending' }, { status: 'cancelled' });
            counts.cancelledInterviews += r.modifiedCount;
        }
    }
    console.log('migrated', jobs.length, 'job(s):', counts);
    await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
