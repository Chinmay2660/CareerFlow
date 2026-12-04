import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Binary } from 'bson';
import { AuthRequest } from '../middleware/auth';
import ResumeVersion from '../models/ResumeVersion';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
function fileDataToBuffer(raw: unknown): Buffer | undefined {
    if (raw == null)
        return undefined;
    if (Buffer.isBuffer(raw)) {
        return raw.length > 0 ? raw : undefined;
    }
    if (raw instanceof Binary) {
        const buf = Buffer.from(raw.value());
        return buf.length > 0 ? buf : undefined;
    }
    if (raw instanceof Uint8Array) {
        const buf = Buffer.from(raw);
        return buf.length > 0 ? buf : undefined;
    }
    if (typeof raw === 'object' &&
        raw !== null &&
        (raw as {
            type?: string;
        }).type === 'Buffer' &&
        Array.isArray((raw as {
            data?: unknown;
        }).data)) {
        const buf = Buffer.from((raw as {
            data: number[];
        }).data);
        return buf.length > 0 ? buf : undefined;
    }
    return undefined;
}
// Files are only ever kept in the database, where they are encrypted at rest. Nothing is written to disk.
export const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.pdf', '.doc', '.docx'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowedTypes.includes(ext)) {
            cb(null, true);
        }
        else {
            cb(new Error('Only PDF, DOC, and DOCX files are allowed'));
        }
    },
});
export const uploadResume = async (req: AuthRequest, res: Response) => {
    try {
        if (!req.file || !req.file.buffer) {
            return res.status(400).json({ success: false, error: 'No file uploaded' });
        }
        const displayName = req.body.name || req.file.originalname;
        const ext = path.extname(req.file.originalname);
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        const resume = await ResumeVersion.create({
            userId: req.user._id,
            name: displayName,
            fileUrl: `/uploads/resumes/${uniqueSuffix}${ext}`,
            fileData: req.file.buffer,
            size: req.file.size,
        });
        const lean = resume.toObject();
        delete (lean as { fileData?: Buffer }).fileData;
        return res.status(201).json({ success: true, resume: lean });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};
const MIME_BY_EXT: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
function contentTypeForResume(fileUrl: string): string {
    const ext = path.extname(fileUrl).toLowerCase();
    return MIME_BY_EXT[ext] || 'application/octet-stream';
}
function setResumeFileHeaders(res: Response, resume: {
    fileUrl: string;
    name: string;
}): void {
    const contentType = contentTypeForResume(resume.fileUrl);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(resume.name || 'resume')}"`);
}
function sendResumeBufferFromMongo(req: Request, res: Response, buf: Buffer, resume: {
    name: string;
    fileUrl: string;
}): void {
    const contentType = contentTypeForResume(resume.fileUrl);
    const safeName = (resume.name || 'resume').replace(/[/\\?%*:|"<>]/g, '_');
    const ext = path.extname(resume.fileUrl) || '.pdf';
    const fileName = `${safeName}${ext}`;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, no-cache');
    const range = req.headers.range;
    if (range && buf.length > 0) {
        const m = /^bytes=(\d*)-(\d*)$/.exec(range);
        if (m) {
            const total = buf.length;
            let start = m[1] !== '' ? parseInt(m[1], 10) : 0;
            let end = m[2] !== '' ? parseInt(m[2], 10) : total - 1;
            if (Number.isNaN(start) || start < 0)
                start = 0;
            if (Number.isNaN(end))
                end = total - 1;
            if (start >= total) {
                res.setHeader('Content-Range', `bytes */${total}`);
                res.status(416).end();
                return;
            }
            end = Math.min(end, total - 1);
            if (start > end) {
                res.setHeader('Content-Range', `bytes */${total}`);
                res.status(416).end();
                return;
            }
            const slice = buf.subarray(start, end + 1);
            res.status(206);
            res.setHeader('Content-Range', `bytes ${start}-${start + slice.length - 1}/${total}`);
            res.setHeader('Content-Length', slice.length);
            res.end(slice);
            return;
        }
    }
    res.setHeader('Content-Length', buf.length);
    res.send(buf);
}
export const downloadResumeFile = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, error: 'Invalid resume id' });
        }
        const resume = await ResumeVersion.findOne({ _id: id, userId: req.user._id }).select('+fileData');
        if (!resume) {
            return res.status(404).json({ success: false, error: 'Resume not found' });
        }
        const buf = fileDataToBuffer(resume.fileData as unknown);
        if (buf && buf.length > 0) {
            sendResumeBufferFromMongo(req, res, buf, resume);
            return;
        }
        return res.status(404).json({
            success: false,
            error: 'Resume file is not available',
            hint: 'Upload this resume again from Resume Manager.',
        });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};
export const getResumes = async (req: AuthRequest, res: Response) => {
    try {
        const resumes = await ResumeVersion.find({ userId: req.user._id })
            .sort({ createdAt: -1 })
            .lean();
        res.json({ success: true, resumes });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};
export const deleteResume = async (req: AuthRequest, res: Response) => {
    try {
        const { id } = req.params;
        const resume = await ResumeVersion.findOne({ _id: id, userId: req.user._id });
        if (!resume) {
            return res.status(404).json({ success: false, error: 'Resume not found' });
        }
        await ResumeVersion.findByIdAndDelete(id);
        res.json({ success: true, message: 'Resume deleted' });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};
export const renameResume = async (req: AuthRequest, res: Response) => {
    try {
        const name = String(req.body?.name ?? '').trim().slice(0, 120);
        if (!name) {
            return res.status(400).json({ success: false, error: 'Name is required' });
        }
        const resume = await ResumeVersion.findOneAndUpdate({ _id: req.params.id, userId: req.user._id }, { name }, { new: true }).select('-fileData');
        if (!resume) {
            return res.status(404).json({ success: false, error: 'Resume not found' });
        }
        res.json({ success: true, resume });
    }
    catch (error: any) {
        res.status(500).json({ success: false, error: error.message });
    }
};
