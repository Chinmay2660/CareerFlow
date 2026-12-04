import crypto from 'crypto';
import mongoose, { Schema } from 'mongoose';

/**
 * Field-level encryption at rest (AES-256-GCM). The database only holds ciphertext for sensitive fields
 * (company, role, compensation, notes, HR contact details, resume files); the key lives in ENCRYPTION_KEY
 * on the server and is never stored with the data. Reads decrypt transparently, and legacy plaintext values
 * are passed through (and encrypted on their next write or via `npm run encrypt:migrate`).
 */
const PREFIX = 'enc:v1:';
const BIN_MAGIC = Buffer.from('ENCB1');
const DEV_KEY_SOURCE = 'careerflow-dev-only-key-change-me';

let cachedKey: Buffer | null = null;

export function getEncryptionKey(env: NodeJS.ProcessEnv = process.env): Buffer {
    if (cachedKey && env === process.env) return cachedKey;
    const secret = env.ENCRYPTION_KEY;
    let key: Buffer;
    if (!secret) {
        if (env.NODE_ENV === 'production') throw new Error('ENCRYPTION_KEY must be set in production');
        key = crypto.createHash('sha256').update(DEV_KEY_SOURCE).digest();
    }
    else {
        if (env.NODE_ENV === 'production' && secret.length < 32) throw new Error('ENCRYPTION_KEY must be at least 32 characters in production');
        key = crypto.createHash('sha256').update(secret).digest();
    }
    if (env === process.env) cachedKey = key;
    return key;
}

/** Call at startup so a missing production key fails fast instead of on the first request. */
export function assertEncryptionConfigured(): void {
    getEncryptionKey();
    if (!process.env.ENCRYPTION_KEY) console.warn('⚠️  ENCRYPTION_KEY is not set — using an insecure development key.');
}

function seal(plain: Buffer): Buffer {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
    const ct = Buffer.concat([cipher.update(plain), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), ct]);
}

function open(blob: Buffer): Buffer {
    const iv = blob.subarray(0, 12);
    const tag = blob.subarray(12, 28);
    const ct = blob.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ct), decipher.final()]);
}

export const isEncryptedValue = (v: unknown): boolean => typeof v === 'string' && v.startsWith(PREFIX);

export function encryptValue(v: unknown): unknown {
    if (v === undefined || v === null || v === '') return v;
    if (isEncryptedValue(v)) return v;
    return PREFIX + seal(Buffer.from(JSON.stringify(v), 'utf8')).toString('base64url');
}

export function decryptValue(v: unknown): unknown {
    if (!isEncryptedValue(v)) return v;
    try {
        return JSON.parse(open(Buffer.from((v as string).slice(PREFIX.length), 'base64url')).toString('utf8'));
    }
    catch {
        return null; // wrong key or tampered data: never leak ciphertext to clients
    }
}

function toBuffer(v: unknown): Buffer | undefined {
    if (Buffer.isBuffer(v)) return v;
    if (v && typeof v === 'object' && 'buffer' in (v as object)) {
        const inner = (v as { buffer?: unknown }).buffer;
        if (Buffer.isBuffer(inner)) return inner;
        if (inner instanceof Uint8Array) return Buffer.from(inner);
    }
    if (v instanceof Uint8Array) return Buffer.from(v);
    return undefined;
}

export function encryptBinary(v: unknown): unknown {
    const buf = toBuffer(v);
    if (!buf || buf.length === 0) return v;
    if (buf.subarray(0, BIN_MAGIC.length).equals(BIN_MAGIC)) return v;
    return Buffer.concat([BIN_MAGIC, seal(buf)]);
}

export function decryptBinary(v: unknown): unknown {
    const buf = toBuffer(v);
    if (!buf || !buf.subarray(0, BIN_MAGIC.length).equals(BIN_MAGIC)) return v;
    try {
        return open(buf.subarray(BIN_MAGIC.length));
    }
    catch {
        return undefined;
    }
}

/** Deterministic, non-reversible fingerprint so equality lookups / unique indexes still work on encrypted data. */
export function blindIndex(value: string): string {
    return crypto.createHmac('sha256', getEncryptionKey()).update(`idx:${value}`).digest('hex');
}

type Transform = (v: unknown) => unknown;

/** Applies `fn` to a (possibly nested, possibly inside arrays) dotted path of a plain object. */
function applyPath(target: any, parts: string[], fn: Transform): void {
    if (target === null || target === undefined) return;
    if (Array.isArray(target)) {
        target.forEach((item) => applyPath(item, parts, fn));
        return;
    }
    if (typeof target !== 'object') return;
    const [head, ...rest] = parts;
    if (rest.length === 0) {
        const cur = target[head];
        if (cur === undefined) return;
        target[head] = Array.isArray(cur) ? cur.map(fn) : fn(cur);
        return;
    }
    applyPath(target[head], rest, fn);
}

export interface EncryptionOptions {
    /** Dotted paths holding JSON-serialisable values (strings, numbers, string arrays, nested array fields). */
    fields: string[];
    /** Paths holding binary (Buffer) data. */
    binaryFields?: string[];
}

/** Expands "hrContacts.name" to ["hrContacts.0.name", ...] for a live mongoose document. */
function expandDocPaths(doc: any, parts: string[], prefix: string[] = []): string[] {
    const [head, ...rest] = parts;
    const base = [...prefix, head];
    const val = doc.get(base.join('.'));
    if (rest.length === 0) {
        return Array.isArray(val) ? val.map((_: unknown, i: number) => [...base, String(i)].join('.')) : [base.join('.')];
    }
    if (Array.isArray(val)) return val.flatMap((_: unknown, i: number) => expandDocPaths(doc, rest, [...base, String(i)]));
    return val ? expandDocPaths(doc, rest, base) : [];
}

export function encryptionPlugin(schema: Schema, options: EncryptionOptions): void {
    const binary = options.binaryFields ?? [];
    const plainRun = (obj: any, direction: 'enc' | 'dec') => {
        if (!obj || typeof obj !== 'object') return;
        const f = direction === 'enc' ? encryptValue : decryptValue;
        const b = direction === 'enc' ? encryptBinary : decryptBinary;
        options.fields.forEach((p) => applyPath(obj, p.split('.'), f));
        binary.forEach((p) => applyPath(obj, p.split('.'), b));
    };
    const docRun = (doc: any, direction: 'enc' | 'dec') => {
        const f = direction === 'enc' ? encryptValue : decryptValue;
        const b = direction === 'enc' ? encryptBinary : decryptBinary;
        const apply = (paths: string[], fn: Transform) => paths.forEach((root) => {
            expandDocPaths(doc, root.split('.')).forEach((path) => {
                const cur = doc.get(path);
                if (cur === undefined) return;
                const next = fn(cur);
                if (next === cur) return;
                doc.set(path, next);
                if (direction === 'dec') doc.unmarkModified(path);
            });
        });
        apply(options.fields, f);
        apply(binary, b);
    };

    // Used by the one-off migration script to encrypt raw (driver-level) documents.
    (schema.statics as any).encryptPlain = (obj: any) => { plainRun(obj, 'enc'); return obj; };

    // Writes through document.save()/create(): ciphertext goes to the database...
    schema.pre('save', function () {
        docRun(this, 'enc');
    });
    // ...and the caller gets plaintext back (API responses are built from the saved document).
    schema.post('save', function (doc: any) {
        docRun(doc, 'dec');
    });
    // insertMany (used by seed data); supports both the (next, docs) and (docs) hook signatures
    schema.pre('insertMany', function (a: any, b: any) {
        const docs = Array.isArray(a) ? a : b;
        (Array.isArray(docs) ? docs : [docs]).forEach((d) => plainRun(d, 'enc'));
        if (typeof a === 'function') a();
    } as any);
    // updates: findOneAndUpdate / updateOne / updateMany
    schema.pre(['findOneAndUpdate', 'updateOne', 'updateMany'] as any, function (this: any) {
        const update = this.getUpdate();
        if (!update) return;
        plainRun(update, 'enc');
        if (update.$set) plainRun(update.$set, 'enc');
        if (update.$setOnInsert) plainRun(update.$setOnInsert, 'enc');
    });
    // reads (lean results are plain objects; hydrated documents are decrypted in place)
    const decryptResult = (res: any) => {
        (Array.isArray(res) ? res : [res]).forEach((doc) => {
            if (!doc) return;
            if (doc instanceof mongoose.Document) docRun(doc, 'dec');
            else plainRun(doc, 'dec');
        });
    };
    schema.post(['find', 'findOne', 'findOneAndUpdate', 'findOneAndDelete', 'findOneAndReplace'] as any, function (res: any) {
        decryptResult(res);
    });
    schema.post('insertMany', function (res: any) {
        decryptResult(res);
    });
}
