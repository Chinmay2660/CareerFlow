import { useMemo, useState } from 'react';
import { addDays, format, formatDistanceToNowStrict, isPast, isToday, startOfDay } from 'date-fns';
import { Bell, Calendar, Copy, Mail, MessageCircle, Phone, StickyNote, Trash2 } from 'lucide-react';
import { Button } from './ui/button';
import { Disclosure } from './ui/disclosure';
import { Input } from './ui/input';
import { Select } from './ui/select';
import { Textarea } from './ui/textarea';
import { useJobs } from '../hooks/useJobs';
import { useAllInterviews } from '../hooks/useAllInterviews';
import { useContactFollowUp } from '../hooks/useContactFollowUp';
import { gmailComposeHref, normalizePhoneDigits, telHrefFromPhone } from '../lib/phoneNormalize';
import { HrContactRecord } from '../types';
import { EMAIL_TEMPLATES, fillTemplate } from '../lib/emailTemplates';
import { useAuthStore } from '../store/useAuthStore';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const LOG_LABELS: Record<string, string> = { call: 'Call', email: 'Email', message: 'Message', meeting: 'Meeting', note: 'Note' };

function Heading({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
    return (<div className="mb-2 flex items-center justify-between">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{children}</h3>
      {aside}
    </div>);
}

function InfoRow({ icon: Icon, label, children, actions }: { icon: typeof Phone; label: string; children: React.ReactNode; actions?: React.ReactNode }) {
    return (<div className="flex items-center gap-3 px-4 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"><Icon className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1"><p className="text-xs text-slate-500 dark:text-slate-400">{label}</p><div className="truncate text-sm font-medium">{children}</div></div>
      {actions && <div className="flex shrink-0 gap-1">{actions}</div>}
    </div>);
}

const actBtn = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors';
const iconBtn = 'flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800';

/** One calm column for a recruiter: how to reach them, when to follow up, which jobs, what was said. */
export default function HrContactPanel({ contact }: { contact: HrContactRecord }) {
    const { jobs = [] } = useJobs();
    const { data: interviews = [] } = useAllInterviews();
    const { addLog, isLogging, deleteLog, setFollowUp } = useContactFollowUp();
    const [type, setType] = useState('call');
    const [note, setNote] = useState('');
    const [next, setNext] = useState('');
    const [showDate, setShowDate] = useState(false);
    const me = useAuthStore((st) => st.user?.name) ?? '';
    const [tplId, setTplId] = useState('');
    const [tplText, setTplText] = useState('');

    const linked = useMemo(() => {
        const interviewJobIds = new Set(interviews
            .filter((i) => (typeof i.hrContactId === 'object' && i.hrContactId ? i.hrContactId._id : i.hrContactId) === contact._id)
            .map((i) => i.jobId));
        return jobs.filter((j) => interviewJobIds.has(j._id) || (j.hrContacts ?? []).some((h) => h.hrContactId === contact._id));
    }, [jobs, interviews, contact._id]);

    const digits = normalizePhoneDigits(contact.phone ?? '');
    const tel = telHrefFromPhone(contact.phone);
    const waNumber = digits.length === 10 ? `91${digits}` : digits;
    const first = contact.hrName?.trim().split(' ')[0] || 'there';
    const mailto = gmailComposeHref(contact.email, `Following up${linked[0] ? ` on ${linked[0].role}` : ''}`, `Hi ${first},\n\nI wanted to follow up on my application${linked[0] ? ` for the ${linked[0].role} role at ${linked[0].companyName}` : ''}. Could you share an update on the next steps?\n\nThanks,`);
    const nextDate = contact.nextFollowUpAt ? new Date(contact.nextFollowUpAt) : null;
    const overdue = nextDate ? isPast(startOfDay(nextDate)) && !isToday(nextDate) : false;
    const log = [...(contact.log ?? [])].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
    const lastContacted = contact.lastContactedAt ? formatDistanceToNowStrict(new Date(contact.lastContactedAt), { addSuffix: true }).replace(/^0 seconds ago$/, 'just now') : null;
    const submit = () => {
        if (!note.trim()) return;
        addLog({ id: contact._id, type, note: note.trim(), nextFollowUpAt: next || undefined }, { onSuccess: () => { setNote(''); setNext(''); setShowDate(false); } });
    };

    return (<div className="mt-6 space-y-7">
      <div className="grid grid-cols-3 gap-2">
        <a href={digits ? (tel ?? `tel:${contact.phone}`) : undefined} aria-disabled={!digits} className={cn(actBtn, digits ? 'bg-teal-600 text-white hover:bg-teal-700' : 'pointer-events-none border border-slate-200 text-slate-400 dark:border-slate-700')}><Phone className="h-4 w-4" />Call</a>
        <a href={digits ? `https://wa.me/${waNumber}` : undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!digits} className={cn(actBtn, 'border', digits ? 'border-slate-300 hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800' : 'pointer-events-none border-slate-200 text-slate-400 dark:border-slate-700')}><MessageCircle className="h-4 w-4" />WhatsApp</a>
        <a href={mailto || undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!mailto} className={cn(actBtn, 'border', mailto ? 'border-slate-300 hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800' : 'pointer-events-none border-slate-200 text-slate-400 dark:border-slate-700')}><Mail className="h-4 w-4" />Email</a>
      </div>

      <section aria-label="Contact details">
        <dl className="divide-y divide-slate-100 dark:divide-slate-800">
          {([['Phone', contact.phone?.trim()], ['Email', contact.email?.trim()], ['Notes', contact.noticePeriodLwdNote?.trim()]] as const).filter(([k, v]) => v || k !== 'Notes').map(([k, v]) => (
            <div key={k} className="flex items-baseline gap-4 py-2.5 text-sm"><dt className="w-16 shrink-0 text-xs text-slate-500 dark:text-slate-400">{k}</dt><dd className={cn('min-w-0 break-words font-medium', k === 'Notes' && 'whitespace-pre-wrap font-normal')}>{v || <span className="font-normal text-slate-400">Not added</span>}</dd></div>))}
        </dl>
      </section>

      <section>
        <Heading>Follow-up</Heading>
        <div className={cn('rounded-xl p-4', nextDate ? (overdue ? 'bg-red-500/10' : 'bg-teal-500/10') : 'bg-slate-50 dark:bg-slate-800/40')}>
          <div className="flex items-start gap-3">
            <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', nextDate ? (overdue ? 'bg-red-500/15 text-red-600 dark:text-red-400' : 'bg-teal-500/15 text-teal-700 dark:text-teal-300') : 'bg-slate-200/70 text-slate-500 dark:bg-slate-700/60 dark:text-slate-300')}><Bell className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className={cn('text-sm font-semibold', nextDate ? (overdue ? 'text-red-600 dark:text-red-400' : 'text-teal-800 dark:text-teal-200') : 'text-slate-700 dark:text-slate-200')}>
                {nextDate ? `${isToday(nextDate) ? 'Today' : format(nextDate, 'EEEE, MMM d')}${overdue ? ' · overdue' : ''}` : 'No follow-up planned'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{lastContacted ? `Last contacted ${lastContacted}` : 'Not contacted yet'}</p>
            </div>
            {nextDate && <button type="button" onClick={() => setFollowUp({ id: contact._id, nextFollowUpAt: null })} className="inline-flex min-h-[32px] items-center rounded-md px-2 text-xs font-medium text-slate-500 hover:bg-white/60 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white">Clear</button>}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Remind me</span>
            {([[1, 'Tomorrow'], [3, 'In 3 days'], [7, 'In a week'], [14, 'In 2 weeks']] as const).map(([d, l]) => {
              const value = format(addDays(new Date(), d), 'yyyy-MM-dd');
              const on = !!nextDate && format(nextDate, 'yyyy-MM-dd') === value;
              return (<button key={l} type="button" aria-pressed={on} onClick={() => setFollowUp({ id: contact._id, nextFollowUpAt: value })}
                className={cn('inline-flex min-h-[32px] items-center rounded-full border px-3 text-sm font-medium transition-colors', on ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 text-slate-700 hover:bg-white/70 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800')}>{l}</button>);
            })}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">or pick</span>
            <Input type="date" value={nextDate ? format(nextDate, 'yyyy-MM-dd') : ''} onChange={(e) => setFollowUp({ id: contact._id, nextFollowUpAt: e.target.value || null })} className="h-9 w-44 text-sm" aria-label="Pick follow-up date" />
          </div>
        </div>
      </section>


      {linked.length > 0 && (<section>
        <Heading>Applications</Heading>
        <div className="flex flex-wrap gap-1.5">
          {linked.map((j) => <span key={j._id} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">{j.companyName} · {j.role}</span>)}
        </div>
      </section>)}

      <section>
        <Heading>Activity</Heading>
        <div className="rounded-xl bg-slate-50 dark:bg-slate-800/40">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Log a call, message or note…" aria-label="What happened" className="rounded-b-none border-0 bg-transparent focus:ring-0" />
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 p-2 dark:border-slate-800">
            <Select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type" className="h-9 w-32">
              {Object.entries(LOG_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
            {showDate ? <Input type="date" value={next} onChange={(e) => setNext(e.target.value)} className="h-9 w-40 text-sm" aria-label="Follow up on" />
              : <button type="button" onClick={() => setShowDate(true)} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"><Calendar className="h-4 w-4" />Set follow-up</button>}
            <Button type="button" size="sm" onClick={submit} disabled={!note.trim() || isLogging} className="ml-auto h-9">Log</Button>
          </div>
        </div>
        {log.length > 0 && (<ul className="mt-4 space-y-4 border-l border-slate-200 pl-4 dark:border-slate-700">
            {log.map((e) => (<li key={e._id} className="group relative">
                <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-teal-500" aria-hidden />
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 whitespace-pre-wrap break-words text-sm">{e.note}</p>
                  <button type="button" onClick={() => deleteLog({ id: contact._id, logId: e._id })} aria-label="Remove entry" className="shrink-0 rounded p-1.5 text-slate-400 opacity-0 transition-opacity hover:bg-slate-100 hover:text-red-600 focus-visible:opacity-100 group-hover:opacity-100 dark:hover:bg-slate-800"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{LOG_LABELS[e.type] ?? e.type} · {format(new Date(e.at), 'MMM d, h:mm a')}</p>
              </li>))}
          </ul>)}
      </section>
      {contact.email?.trim() && (<Disclosure title="Message templates">
        <div className="space-y-2">
          <Select value={tplId} onChange={(e) => {
              const t = EMAIL_TEMPLATES.find((x) => x.id === e.target.value);
              setTplId(e.target.value);
              setTplText(t ? fillTemplate(t.body, { name: first === 'there' ? '' : first, role: linked[0]?.role ?? '', company: linked[0]?.companyName ?? contact.companyName ?? '', me: me.split(' ')[0] ?? '' }) : '');
          }} aria-label="Template" className="h-10">
            <option value="">Pick a template…</option>
            {EMAIL_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </Select>
          {tplId && (<>
            <Textarea value={tplText} onChange={(e) => setTplText(e.target.value)} rows={8} aria-label="Message" className="text-sm" />
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5" onClick={() => { void navigator.clipboard.writeText(tplText).then(() => toast.success('Copied'), () => toast.error('Could not copy')); }}><Copy className="h-4 w-4" />Copy</Button>
              <a className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-600 px-3 text-sm font-medium text-white hover:bg-teal-700" target="_blank" rel="noopener noreferrer" href={gmailComposeHref(contact.email, fillTemplate(EMAIL_TEMPLATES.find((x) => x.id === tplId)?.subject ?? '', { name: first, role: linked[0]?.role ?? '', company: linked[0]?.companyName ?? '', me }), tplText) ?? undefined}><Mail className="h-4 w-4" />Open in Gmail</a>
            </div>
          </>)}
        </div>
      </Disclosure>)}
    </div>);
}
