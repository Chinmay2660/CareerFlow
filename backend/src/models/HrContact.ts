import { encryptionPlugin } from '../lib/fieldEncryption';
import mongoose, { Schema, Document } from 'mongoose';
// product_based and consultancy are the older, coarser values; kept so existing contacts still load
export type HrCompanyType = 'product_no_dsa' | 'product_medium_dsa' | 'product_heavy_dsa' | 'service_based' | 'service_high_ctc' | 'hr_consultancy' | 'third_party_payroll' | 'big_tech' | 'gcc' | 'startup' | 'fintech_bfsi' | 'product_based' | 'consultancy';
export interface IHrContact extends Document {
    userId: mongoose.Types.ObjectId;
    companyName: string;
    intermediaryCompanyName?: string;
    hrName: string;
    phone: string;
    phoneNormalized?: string;
    email?: string;
    noticePeriodLwdNote?: string;
    companyType?: HrCompanyType;
    shareable: boolean;
    lastContactedAt?: Date;
    nextFollowUpAt?: Date;
    log: Array<{ _id?: mongoose.Types.ObjectId; type: string; note: string; at: Date }>;
    createdAt: Date;
    updatedAt: Date;
}
const ContactLogSchema = new Schema({
    type: { type: String, enum: ['call', 'email', 'message', 'meeting', 'note'], default: 'note' },
    note: { type: String, required: true },
    at: { type: Date, default: Date.now },
});
const HrContactSchema = new Schema<IHrContact>({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyName: { type: String, default: '', trim: true },
    intermediaryCompanyName: { type: String, required: false, trim: true },
    hrName: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    phoneNormalized: { type: String, required: false },
    email: { type: String, trim: true },
    noticePeriodLwdNote: { type: String, trim: true },
    companyType: {
        type: String,
        required: false,
        enum: ['product_no_dsa', 'product_medium_dsa', 'product_heavy_dsa', 'service_based', 'service_high_ctc', 'hr_consultancy', 'third_party_payroll', 'big_tech', 'gcc', 'startup', 'fintech_bfsi', 'product_based', 'consultancy'],
    },
    shareable: { type: Boolean, default: true },
    lastContactedAt: { type: Date },
    nextFollowUpAt: { type: Date },
    log: { type: [ContactLogSchema], default: [] },
}, { timestamps: true });
encryptionPlugin(HrContactSchema, {
    fields: ['companyName', 'intermediaryCompanyName', 'hrName', 'phone', 'email', 'noticePeriodLwdNote', 'log.note'],
});
HrContactSchema.index({ userId: 1, companyName: 1 });
HrContactSchema.index({ userId: 1, phoneNormalized: 1 }, { unique: true, sparse: true });
export default mongoose.model<IHrContact>('HrContact', HrContactSchema);
