import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import HrContact from '../models/HrContact';
import InterviewRound from '../models/InterviewRound';
import { z } from 'zod';
import { blindIndex } from '../lib/fieldEncryption';
import { normalizePhoneDigits, isValidPhoneInput } from '../utils/phoneNormalize';
import type { Types } from 'mongoose';
async function unsetEmptyPhoneNormalized(userId: Types.ObjectId | string): Promise<void> {
    await HrContact.updateMany({ userId, phoneNormalized: '' }, { $unset: { phoneNormalized: 1 } });
}
const companyTypeEnum = z.enum([
    'product_no_dsa',
    'product_medium_dsa',
    'product_heavy_dsa',
    'service_based',
    'service_high_ctc',
    'hr_consultancy',
    'third_party_payroll',
    'big_tech',
    'gcc',
    'startup',
    'fintech_bfsi',
    'product_based',
    'consultancy',
]);
type HrBody = {
    companyName?: string;
    intermediaryCompanyName?: string;
    hrName?: string;
    phone?: string;
    email?: string;
    noticePeriodLwdNote?: string;
    companyType?: z.infer<typeof companyTypeEnum>;
};
function trimOrEmpty(s: string | undefined): string {
    return (s ?? '').trim();
}
export function hrContactHasAtLeastOneField(input: HrBody): boolean {
    if (trimOrEmpty(input.companyName))
        return true;
    if (trimOrEmpty(input.intermediaryCompanyName))
        return true;
    if (trimOrEmpty(input.hrName))
        return true;
    if (normalizePhoneDigits(trimOrEmpty(input.phone)))
        return true;
    if (trimOrEmpty(input.email))
        return true;
    if (trimOrEmpty(input.noticePeriodLwdNote))
        return true;
    if (input.companyType !== undefined)
        return true;
    return false;
}
const optionalCompanyType = z.preprocess((v) => (v === '' || v === null || v === undefined ? undefined : v), companyTypeEnum.optional());
const optionalPhone = z
    .string()
    .optional()
    .refine((val) => isValidPhoneInput(val), {
        message: 'Phone number must be exactly 10 digits.',
    });
const optionalHrFields = {
    companyName: z.string().optional(),
    intermediaryCompanyName: z.string().optional(),
    hrName: z.string().optional(),
    phone: optionalPhone,
    email: z.union([z.string().email(), z.literal('')]).optional(),
    noticePeriodLwdNote: z.string().max(5000).optional(),
    companyType: optionalCompanyType,
    shareable: z.boolean().optional(),
};
const createHrContactSchema = z
    .object(optionalHrFields)
    .superRefine((data, ctx) => {
    if (!hrContactHasAtLeastOneField(data)) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'At least one field must be filled.',
        });
    }
});
const updateHrContactSchema = z.object(optionalHrFields).partial();
async function assertUniquePhone(userId: string, phoneNormalized: string, excludeId?: string): Promise<boolean> {
    if (!phoneNormalized) {
        return true;
    }
    const query: Record<string, unknown> = {
        userId,
        phoneNormalized: blindIndex(phoneNormalized),
    };
    if (excludeId) {
        query._id = { $ne: excludeId };
    }
    const existing = await HrContact.findOne(query).lean();
    return !existing;
}
const ALLOWED_PAGE_SIZES = [5, 10, 15, 20] as const;
const DEFAULT_PAGE_SIZE = 10;
export function sortHrContacts<T extends { companyName?: string; createdAt?: Date | string }>(contacts: T[]): T[] {
    return [...contacts].sort((a, b) => {
        const byName = (a.companyName ?? '').localeCompare(b.companyName ?? '', undefined, { sensitivity: 'base' });
        if (byName !== 0) return byName;
        return new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime();
    });
}
function parseListHrContactsQuery(req: AuthRequest): { all: boolean; page: number; limit: number } {
    const allRaw = req.query.all;
    const all = allRaw === 'true' || allRaw === '1';
    const pageRaw = parseInt(String(req.query.page ?? '1'), 10);
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    const limitRaw = parseInt(String(req.query.limit ?? String(DEFAULT_PAGE_SIZE)), 10);
    const limit = ALLOWED_PAGE_SIZES.includes(limitRaw as (typeof ALLOWED_PAGE_SIZES)[number])
        ? limitRaw
        : DEFAULT_PAGE_SIZE;
    return { all, page, limit };
}
export const listHrContacts = async (req: AuthRequest, res: Response) => {
    try {
        const { all, page, limit } = parseListHrContactsQuery(req);
        const filter = { userId: req.user._id };
        // Picker search: fields are encrypted at rest, so match after decrypting (a user's list is small)
        if (typeof req.query.q === 'string' || typeof req.query.id === 'string') {
            const q = String(req.query.q ?? '').trim().toLowerCase();
            const id = String(req.query.id ?? '');
            const rows = sortHrContacts(await HrContact.find(filter).lean());
            const hits = rows.filter((c: any) => id
                ? String(c._id) === id
                : !q || [c.companyName, c.intermediaryCompanyName, c.hrName, c.phone, c.email].some((v) => typeof v === 'string' && v.toLowerCase().includes(q)));
            return res.json({ success: true, hrContacts: hits.slice(0, 15) });
        }
        if (all) {
            const contacts = sortHrContacts(await HrContact.find(filter).lean());
            return res.json({ success: true, hrContacts: contacts });
        }
        const skip = (page - 1) * limit;
        const sorted = sortHrContacts(await HrContact.find(filter).lean());
        const total = sorted.length;
        const contacts = sorted.slice(skip, skip + limit);
        const totalPages = Math.max(1, Math.ceil(total / limit));
        return res.json({
            success: true,
            hrContacts: contacts,
            total,
            page,
            limit,
            totalPages,
        });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};
export const createHrContact = async (req: AuthRequest, res: Response) => {
    try {
        const data = createHrContactSchema.parse(req.body);
        await unsetEmptyPhoneNormalized(req.user._id);
        const phoneNormalized = normalizePhoneDigits(trimOrEmpty(data.phone));
        if (phoneNormalized) {
            const isUnique = await assertUniquePhone(req.user._id.toString(), phoneNormalized);
            if (!isUnique) {
                return res.status(409).json({
                    success: false,
                    error: 'This phone number is already saved for another HR contact.',
                });
            }
        }
        const noticeNote = data.noticePeriodLwdNote !== undefined && trimOrEmpty(data.noticePeriodLwdNote) !== ''
            ? trimOrEmpty(data.noticePeriodLwdNote)
            : undefined;
        const intermediary = data.intermediaryCompanyName !== undefined
            ? trimOrEmpty(data.intermediaryCompanyName)
            : undefined;
        const doc: Record<string, unknown> = {
            userId: req.user._id,
            companyName: trimOrEmpty(data.companyName),
            hrName: trimOrEmpty(data.hrName),
            phone: trimOrEmpty(data.phone),
            email: data.email !== undefined ? trimOrEmpty(data.email) || undefined : undefined,
            noticePeriodLwdNote: noticeNote,
            companyType: data.companyType,
            shareable: data.shareable ?? true,
        };
        if (data.intermediaryCompanyName !== undefined) {
            doc.intermediaryCompanyName = intermediary === '' ? undefined : intermediary;
        }
        if (phoneNormalized) {
            doc.phoneNormalized = blindIndex(phoneNormalized);
        }
        const hrContact = await HrContact.create(doc);
        res.status(201).json({ success: true, hrContact });
    }
    catch (error: any) {
        if (error instanceof z.ZodError) {
            const first = error.issues[0];
            const msg = first?.message ?? 'Invalid input';
            return res.status(400).json({ success: false, error: msg, details: error.issues });
        }
        if (error?.code === 11000) {
            return res.status(409).json({
                success: false,
                error: 'This phone number is already saved for another HR contact.',
            });
        }
        res.status(500).json({ success: false, error: error.message });
    }
};
export const updateHrContact = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const data = updateHrContactSchema.parse(req.body);
        await unsetEmptyPhoneNormalized(req.user._id);
        const existing = await HrContact.findOne({ _id: id, userId: req.user._id });
        if (!existing) {
            return res.status(404).json({ success: false, error: 'HR contact not found' });
        }
        const merged: HrBody = {
            companyName: data.companyName !== undefined ? trimOrEmpty(data.companyName) : existing.companyName,
            intermediaryCompanyName: data.intermediaryCompanyName !== undefined
                ? trimOrEmpty(data.intermediaryCompanyName)
                : existing.intermediaryCompanyName ?? '',
            hrName: data.hrName !== undefined ? trimOrEmpty(data.hrName) : existing.hrName,
            phone: data.phone !== undefined ? trimOrEmpty(data.phone) : existing.phone,
            email: data.email !== undefined ? trimOrEmpty(data.email) : existing.email ?? '',
            noticePeriodLwdNote: data.noticePeriodLwdNote !== undefined
                ? trimOrEmpty(data.noticePeriodLwdNote)
                : existing.noticePeriodLwdNote ?? '',
            companyType: data.companyType !== undefined ? data.companyType : existing.companyType,
        };
        if (!hrContactHasAtLeastOneField(merged)) {
            return res.status(400).json({
                success: false,
                error: 'At least one field must remain filled.',
            });
        }
        const updatePayload: Record<string, unknown> = {};
        if (data.companyName !== undefined) {
            updatePayload.companyName = trimOrEmpty(data.companyName);
        }
        if (data.hrName !== undefined) {
            updatePayload.hrName = trimOrEmpty(data.hrName);
        }
        if (data.email !== undefined) {
            updatePayload.email = trimOrEmpty(data.email) || undefined;
        }
        if (data.companyType !== undefined) {
            updatePayload.companyType = data.companyType;
        }
        if (data.shareable !== undefined) {
            updatePayload.shareable = data.shareable;
        }
        if (data.noticePeriodLwdNote !== undefined) {
            updatePayload.noticePeriodLwdNote =
                trimOrEmpty(data.noticePeriodLwdNote) === ''
                    ? undefined
                    : trimOrEmpty(data.noticePeriodLwdNote);
        }
        const $unset: Record<string, 1> = {};
        if (data.intermediaryCompanyName !== undefined) {
            const t = trimOrEmpty(data.intermediaryCompanyName);
            if (t === '') {
                $unset.intermediaryCompanyName = 1;
            }
            else {
                updatePayload.intermediaryCompanyName = t;
            }
        }
        const $set: Record<string, unknown> = { ...updatePayload };
        if (data.phone !== undefined) {
            const phoneNormalized = normalizePhoneDigits(trimOrEmpty(data.phone));
            $set.phone = trimOrEmpty(data.phone);
            if (phoneNormalized) {
                const isUnique = await assertUniquePhone(req.user._id.toString(), phoneNormalized, id);
                if (!isUnique) {
                    return res.status(409).json({
                        success: false,
                        error: 'This phone number is already saved for another HR contact.',
                    });
                }
                $set.phoneNormalized = blindIndex(phoneNormalized);
            }
            else {
                $unset.phoneNormalized = 1;
            }
        }
        const mongoUpdate: {
            $set?: Record<string, unknown>;
            $unset?: Record<string, 1>;
        } = {};
        if (Object.keys($set).length > 0) {
            mongoUpdate.$set = $set;
        }
        if (Object.keys($unset).length > 0) {
            mongoUpdate.$unset = $unset;
        }
        if (Object.keys(mongoUpdate).length === 0) {
            return res.json({ success: true, hrContact: existing });
        }
        const hrContact = await HrContact.findByIdAndUpdate(id, mongoUpdate, { new: true });
        res.json({ success: true, hrContact });
    }
    catch (error: any) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ success: false, error: error.issues });
        }
        if (error?.code === 11000) {
            return res.status(409).json({
                success: false,
                error: 'This phone number is already saved for another HR contact.',
            });
        }
        res.status(500).json({ success: false, error: error.message });
    }
};
export const deleteHrContact = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const deleted = await HrContact.findOneAndDelete({ _id: id, userId: req.user._id });
        if (!deleted) {
            return res.status(404).json({ success: false, error: 'HR contact not found' });
        }
        await InterviewRound.updateMany({ hrContactId: id }, { $unset: { hrContactId: 1 } });
        res.json({ success: true, message: 'HR contact deleted' });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};

const logSchema = z.object({
    type: z.enum(['call', 'email', 'message', 'meeting', 'note']).default('note'),
    note: z.string().trim().min(1, 'Note is required').max(2000),
    nextFollowUpAt: z.string().optional(),
});
export const addContactLog = async (req: AuthRequest, res: Response) => {
    try {
        const data = logSchema.parse(req.body);
        const contact = await HrContact.findOne({ _id: req.params.id, userId: req.user._id });
        if (!contact) {
            return res.status(404).json({ success: false, error: 'HR contact not found' });
        }
        contact.log.push({ type: data.type, note: data.note, at: new Date() });
        contact.lastContactedAt = new Date();
        if (data.nextFollowUpAt) {
            contact.nextFollowUpAt = new Date(data.nextFollowUpAt);
        }
        await contact.save();
        res.status(201).json({ success: true, hrContact: contact });
    }
    catch (error: any) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({ success: false, error: error.issues });
        }
        res.status(500).json({ success: false, error: error.message });
    }
};
export const deleteContactLog = async (req: AuthRequest, res: Response) => {
    try {
        const result = await HrContact.updateOne({ _id: req.params.id, userId: req.user._id }, { $pull: { log: { _id: req.params.logId } } });
        if (result.matchedCount === 0) {
            return res.status(404).json({ success: false, error: 'HR contact not found' });
        }
        res.json({ success: true, hrContact: await HrContact.findOne({ _id: req.params.id, userId: req.user._id }) });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};
export const setContactFollowUp = async (req: AuthRequest, res: Response) => {
    try {
        const raw = req.body?.nextFollowUpAt;
        const update = raw ? { $set: { nextFollowUpAt: new Date(raw) } } : { $unset: { nextFollowUpAt: 1 as const } };
        const result = await HrContact.updateOne({ _id: req.params.id, userId: req.user._id }, update);
        if (result.matchedCount === 0) {
            return res.status(404).json({ success: false, error: 'HR contact not found' });
        }
        res.json({ success: true, hrContact: await HrContact.findOne({ _id: req.params.id, userId: req.user._id }) });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};
