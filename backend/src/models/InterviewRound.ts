import { encryptionPlugin } from '../lib/fieldEncryption';
import mongoose, { Schema, Document } from 'mongoose';
export interface IInterviewRound extends Document {
    jobId: mongoose.Types.ObjectId;
    hrContactId?: mongoose.Types.ObjectId;
    stage: string;
    date: Date;
    time?: string;
    endTime?: string;
    notesMarkdown?: string;
    interviewers?: string;
    meetingLink?: string;
    location?: string;
    prepChecklist: Array<{ _id?: mongoose.Types.ObjectId; text: string; done: boolean }>;
    questions: Array<{ _id?: mongoose.Types.ObjectId; question: string; answer?: string }>;
    status: 'pending' | 'completed' | 'cancelled';
    createdAt: Date;
}
const InterviewRoundSchema = new Schema<IInterviewRound>({
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true },
    hrContactId: { type: Schema.Types.ObjectId, ref: 'HrContact' },
    stage: { type: String, required: true },
    date: { type: Date, required: true },
    time: { type: String },
    endTime: { type: String },
    notesMarkdown: { type: String },
    interviewers: { type: String },
    meetingLink: { type: String },
    location: { type: String },
    prepChecklist: { type: [new Schema({ text: { type: String, required: true }, done: { type: Boolean, default: false } })], default: [] },
    questions: { type: [new Schema({ question: { type: String, required: true }, answer: { type: String } })], default: [] },
    status: {
        type: String,
        enum: ['pending', 'completed', 'cancelled'],
        default: 'pending',
    },
}, { timestamps: true });
encryptionPlugin(InterviewRoundSchema, { fields: ['stage', 'notesMarkdown', 'interviewers', 'meetingLink', 'location', 'prepChecklist.text', 'questions.question', 'questions.answer'] });
InterviewRoundSchema.index({ jobId: 1, date: 1 });
export default mongoose.model<IInterviewRound>('InterviewRound', InterviewRoundSchema);
