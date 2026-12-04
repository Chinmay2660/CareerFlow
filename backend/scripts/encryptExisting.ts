/**
 * One-off migration: encrypts sensitive fields of documents that were saved before encryption was enabled.
 * Safe to re-run (already-encrypted values are skipped). Usage: npm run encrypt:migrate
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
dotenv.config();
import Job from '../src/models/Job';
import HrContact from '../src/models/HrContact';
import InterviewRound from '../src/models/InterviewRound';
import ResumeVersion from '../src/models/ResumeVersion';
import { assertEncryptionConfigured, blindIndex } from '../src/lib/fieldEncryption';

const models: Array<[string, any]> = [['jobs', Job], ['hrcontacts', HrContact], ['interviews', InterviewRound], ['resumes', ResumeVersion]];

async function main() {
    assertEncryptionConfigured();
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');
    await mongoose.connect(process.env.MONGODB_URI);
    for (const [label, Model] of models) {
        let migrated = 0;
        const cursor = Model.collection.find({});
        for await (const raw of cursor) {
            const before = JSON.stringify(raw, (_k, v) => (v && v._bsontype === 'Binary' ? `bin:${v.length()}` : v));
            const doc = { ...raw };
            // Legacy resumes kept as plaintext files on disk are moved into the (encrypted) database record.
            let legacyFile: string | undefined;
            if (label === 'resumes' && !doc.fileData && typeof doc.fileUrl === 'string' && !doc.fileUrl.startsWith('enc:')) {
                const candidate = path.join(process.cwd(), 'uploads', 'resumes', path.basename(doc.fileUrl));
                if (fs.existsSync(candidate)) {
                    doc.fileData = fs.readFileSync(candidate);
                    legacyFile = candidate;
                }
            }
            Model.encryptPlain(doc);
            if (label === 'hrcontacts' && typeof doc.phoneNormalized === 'string' && !/^[0-9a-f]{64}$/.test(doc.phoneNormalized)) {
                doc.phoneNormalized = blindIndex(doc.phoneNormalized);
            }
            const after = JSON.stringify(doc, (_k, v) => (v && v._bsontype === 'Binary' ? `bin:${v.length()}` : v));
            if (before === after) continue;
            const { _id, ...rest } = doc;
            await Model.collection.replaceOne({ _id }, rest);
            if (legacyFile) fs.unlinkSync(legacyFile);
            migrated++;
        }
        console.log(`${label}: ${migrated} document(s) encrypted`);
    }
    await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
