import { encryptionPlugin } from '../lib/fieldEncryption';
import mongoose, { Schema, Document } from 'mongoose';
export interface IResumeVersion extends Document {
    userId: mongoose.Types.ObjectId;
    name: string;
    fileUrl: string;
    fileData?: Buffer;
    size?: number;
    createdAt: Date;
    updatedAt: Date;
}
const ResumeVersionSchema = new Schema<IResumeVersion>({
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    fileUrl: { type: String, required: true },
    fileData: { type: Buffer, select: false },
    size: { type: Number },
}, { timestamps: true });
encryptionPlugin(ResumeVersionSchema, { fields: ['name', 'fileUrl'], binaryFields: ['fileData'] });
ResumeVersionSchema.index({ userId: 1 });
export default mongoose.model<IResumeVersion>('ResumeVersion', ResumeVersionSchema);
