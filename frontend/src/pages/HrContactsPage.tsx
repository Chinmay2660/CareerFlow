import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { HR_CONTACTS_DEFAULT_PAGE_SIZE, HR_CONTACTS_PAGE_SIZES, useHrContacts, HrContactInput, type HrContactsPageSize, } from '../hooks/useHrContacts';
import { HrContactRecord } from '../types';
import { filterHrContactsList } from '../lib/hrContactFilter';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../components/ui/dialog';
import { Textarea } from '../components/ui/textarea';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { PageHeader } from '../components/PageHeader';
import { Select } from '../components/ui/select';
import { Skeleton } from '../components/ui/skeleton';
import { HR_ACTIONS_TD_CLASS, HR_ACTIONS_TH_CLASS, HR_TH_BASE } from '../lib/hrContactsClasses';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { getHrContactsDataColumns } from '../lib/hrContactsDataColumns';
import HrContactPanel from '../components/HrContactPanel';
import DirtyGuard from '../components/DirtyGuard';
import { useJobs } from '../hooks/useJobs';
import { useAllInterviews } from '../hooks/useAllInterviews';
import { useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import { downloadTextFile, parseCsv, toCsv } from '../lib/csv';
import { formatDistanceToNowStrict, isPast, isToday, startOfDay, format } from 'date-fns';
import { mailtoHrefFromEmail, normalizePhoneDigits, telHrefFromPhone, validatePhoneInput } from '../lib/phoneNormalize';
import { Plus, Pencil, Trash2, Building2, StickyNote, Eye, ChevronLeft, ChevronRight, Share2, Copy, Link2Off, Search, Download, Upload } from 'lucide-react';
import { HR_COMPANY_TYPE_OPTIONS, hrCompanyTypeLabel, needsClientName } from '../lib/hrCompanyTypes';
import { useHrContactShare } from '../hooks/useHrContactShare';
const emptyForm: HrContactInput = {
    companyName: '',
    companyType: '',
    intermediaryCompanyName: '',
    hrName: '',
    phone: '',
    email: '',
    noticePeriodLwdNote: '',
    shareable: true,
};
function hasAtLeastOneHrField(f: HrContactInput): boolean {
    if (f.companyName.trim())
        return true;
    if (f.hrName.trim())
        return true;
    if (normalizePhoneDigits(f.phone))
        return true;
    if (f.email?.trim())
        return true;
    if ((f.noticePeriodLwdNote ?? '').trim())
        return true;
    return false;
}
export default function HrContactsPage() {
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState<HrContactsPageSize>(HR_CONTACTS_DEFAULT_PAGE_SIZE);
    const [searchQuery, setSearchQuery] = useState('');
    const [shareableFilter, setShareableFilter] = useState<'all' | 'shareable' | 'private'>('all');
    const [quick, setQuick] = useState<'all' | 'due' | 'never' | 'unlinked'>('all');
    const [sortBy, setSortBy] = useState<'company' | 'recent' | 'followup'>('company');
    const { hrContacts: allContacts, isLoading, createHrContact, updateHrContact, deleteHrContact, isSaving, isDeleting, } = useHrContacts({
        paginate: false,
    });
    const filteredContacts = useMemo(
        () => filterHrContactsList(allContacts, searchQuery, shareableFilter),
        [allContacts, searchQuery, shareableFilter],
    );
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editing, setEditing] = useState<HrContactRecord | null>(null);
    const [form, setForm] = useState<HrContactInput>(emptyForm);
    const [formError, setFormError] = useState<string | null>(null);
    const [deleteId, setDeleteId] = useState<string | null>(null);
    const [viewing, setViewing] = useState<HrContactRecord | null>(null);
    // ?contact=<id> (from the Today page) opens that contact's panel
    const [params, setParams] = useSearchParams();
    const wantedId = params.get('contact');
    const wanted = wantedId ? allContacts.find((c) => c._id === wantedId) : undefined;
    if (wanted && viewing !== wanted) setViewing(wanted);
    useEffect(() => { if (wanted) setParams({}, { replace: true }); }, [wanted, setParams]);
    const [shareDialogOpen, setShareDialogOpen] = useState(false);
    const [confirmRevoke, setConfirmRevoke] = useState(false);
    const [formSnapshot, setFormSnapshot] = useState('');
    const { share, isLoading: isShareLoading, enableShare, revokeShare, isEnabling, isRevoking } = useHrContactShare();
    const baseColumns = useMemo(() => getHrContactsDataColumns(), []);
    const { jobs = [] } = useJobs();
    const { data: interviews = [] } = useAllInterviews();
    const queryClient = useQueryClient();
    const csvInputRef = useRef<HTMLInputElement>(null);
    const [importing, setImporting] = useState(false);
    // contact id -> number of applications they're linked to (via a job's contacts or an interview)
    const linkedCounts = useMemo(() => {
        const sets = new Map<string, Set<string>>();
        const add = (contactId: string | undefined, jobId: string) => { if (contactId) (sets.get(contactId) ?? sets.set(contactId, new Set()).get(contactId)!).add(jobId); };
        jobs.forEach((j) => (j.hrContacts ?? []).forEach((h) => add(h.hrContactId, j._id)));
        interviews.forEach((i) => add(typeof i.hrContactId === 'object' && i.hrContactId ? i.hrContactId._id : (i.hrContactId as string | undefined), i.jobId));
        return new Map([...sets].map(([k, v]) => [k, v.size]));
    }, [jobs, interviews]);
    const visibleContacts = useMemo(() => {
        const today = startOfDay(new Date());
        let list = filteredContacts;
        if (quick === 'due') list = list.filter((c) => c.nextFollowUpAt && startOfDay(new Date(c.nextFollowUpAt)) <= today);
        else if (quick === 'never') list = list.filter((c) => !c.lastContactedAt);
        else if (quick === 'unlinked') list = list.filter((c) => !linkedCounts.get(c._id));
        const ts = (v?: string, fallback = Infinity) => (v ? new Date(v).getTime() : fallback);
        if (sortBy === 'recent') list = [...list].sort((a, b) => ts(b.lastContactedAt, 0) - ts(a.lastContactedAt, 0));
        else if (sortBy === 'followup') list = [...list].sort((a, b) => ts(a.nextFollowUpAt) - ts(b.nextFollowUpAt));
        return list;
    }, [filteredContacts, quick, sortBy, linkedCounts]);
    const listTotal = visibleContacts.length;
    const listTotalPages = Math.max(1, Math.ceil(listTotal / pageSize));
    const hrContacts = visibleContacts.slice((page - 1) * pageSize, page * pageSize);
    const dataColumns = useMemo(() => [
        ...baseColumns,
        {
            title: 'Status',
            tdClass: baseColumns[1].tdClass,
            render: (row: HrContactRecord) => {
                if (row.nextFollowUpAt) {
                    const d = new Date(row.nextFollowUpAt);
                    const overdue = isPast(startOfDay(d)) && !isToday(d);
                    return <span className={cn('inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium', overdue ? 'bg-red-500/10 text-red-600 dark:text-red-400' : 'bg-teal-500/10 text-teal-700 dark:text-teal-300')}>{overdue ? `Overdue · ${format(d, 'MMM d')}` : isToday(d) ? 'Follow up today' : `Follow up ${format(d, 'MMM d')}`}</span>;
                }
                return <span className="whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">{row.lastContactedAt ? `Contacted ${formatDistanceToNowStrict(new Date(row.lastContactedAt), { addSuffix: true })}` : 'Never contacted'}</span>;
            },
        },
    ], [baseColumns]);
    const exportCsv = () => {
        const header = ['Company', 'HR name', 'Phone', 'Email', 'Notes', 'Next follow-up', 'Last contacted'];
        const rows = allContacts.map((c) => [c.companyName ?? '', c.hrName ?? '', c.phone ?? '', c.email ?? '', c.noticePeriodLwdNote ?? '', c.nextFollowUpAt ? c.nextFollowUpAt.slice(0, 10) : '', c.lastContactedAt ? c.lastContactedAt.slice(0, 10) : '']);
        downloadTextFile('hr-contacts.csv', toCsv([header, ...rows]));
    };
    const importCsv = async (file?: File) => {
        if (!file) return;
        setImporting(true);
        try {
            const [head, ...rows] = parseCsv(await file.text());
            const idx = (...names: string[]) => head.findIndex((h) => names.includes(h.trim().toLowerCase()));
            const col = { company: idx('company', 'company name'), name: idx('hr name', 'name', 'recruiter', 'contact'), phone: idx('phone', 'mobile', 'phone number'), email: idx('email', 'e-mail'), notes: idx('notes', 'note') };
            let added = 0, skipped = 0;
            for (const r of rows) {
                const get = (i: number) => (i >= 0 ? (r[i] ?? '').trim() : '');
                try {
                    await api.post('/hr-contacts', { companyName: get(col.company), hrName: get(col.name), phone: normalizePhoneDigits(get(col.phone)), email: get(col.email), noticePeriodLwdNote: get(col.notes) });
                    added++;
                }
                catch { skipped++; }
            }
            void queryClient.invalidateQueries({ queryKey: ['hr-contacts'] });
            toast.success(`Imported ${added} contact${added === 1 ? '' : 's'}`, { description: skipped ? `${skipped} skipped (invalid phone or duplicate).` : undefined });
        }
        finally {
            setImporting(false);
            if (csvInputRef.current) csvInputRef.current.value = '';
        }
    };
    // Keep the page in range and return to page 1 when filters change (adjusting state while rendering)
    if (listTotal !== undefined) {
        const target = listTotal === 0 ? 1 : Math.min(page, listTotalPages ?? 1);
        if (target !== page) setPage(target);
    }
    const filterKey = `${searchQuery}|${shareableFilter}|${quick}|${sortBy}|${pageSize}`;
    const [seenFilterKey, setSeenFilterKey] = useState(filterKey);
    if (seenFilterKey !== filterKey) {
        setSeenFilterKey(filterKey);
        setPage(1);
    }
    const openCreate = () => {
        setFormSnapshot(JSON.stringify(emptyForm));
        setEditing(null);
        setForm(emptyForm);
        setFormError(null);
        setDialogOpen(true);
    };
    const openEdit = (row: HrContactRecord) => {
        setEditing(row);
        const initial: HrContactInput = {
            companyName: row.companyName ?? '',
            companyType: row.companyType === 'consultancy' ? 'hr_consultancy' : (row.companyType ?? ''), // the old value means the same thing
            intermediaryCompanyName: row.intermediaryCompanyName ?? '',
            hrName: row.hrName ?? '',
            phone: row.phone ?? '',
            email: row.email ?? '',
            noticePeriodLwdNote: row.noticePeriodLwdNote ?? '',
            shareable: row.shareable ?? true,
        };
        setFormSnapshot(JSON.stringify(initial));
        setForm(initial);
        setFormError(null);
        setDialogOpen(true);
    };
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError(null);
        if (!hasAtLeastOneHrField(form)) {
            setFormError('Fill in at least one field before saving.');
            return;
        }
        const phoneError = validatePhoneInput(form.phone);
        if (phoneError) {
            setFormError(phoneError);
            return;
        }
        try {
            const payload: HrContactInput = {
                companyName: form.companyName.trim(),
                companyType: form.companyType || undefined,
                // only consultancies and payroll agencies have a client; clear it if the type changed away
                intermediaryCompanyName: needsClientName(form.companyType) ? (form.intermediaryCompanyName ?? '').trim() : '',
                hrName: form.hrName.trim(),
                phone: form.phone.trim(),
                email: form.email?.trim() || undefined,
                noticePeriodLwdNote: form.noticePeriodLwdNote?.trim() ?? '',
                shareable: form.shareable ?? true,
            };
            if (editing) {
                await updateHrContact({ id: editing._id, ...payload });
            }
            else {
                await createHrContact(payload);
            }
            setDialogOpen(false);
            setEditing(null);
            setForm(emptyForm);
        }
        catch (err: unknown) {
            const axiosErr = err as {
                response?: {
                    data?: {
                        error?: unknown;
                    };
                };
            };
            const raw = axiosErr?.response?.data?.error;
            const msg = typeof raw === 'string'
                ? raw
                : Array.isArray(raw)
                    ? 'Please check the form fields.'
                    : 'Could not save HR contact.';
            setFormError(msg);
        }
    };
    const confirmDelete = async () => {
        if (!deleteId) {
            return;
        }
        await deleteHrContact(deleteId);
        setDeleteId(null);
    };
    const copyShareUrl = async (url: string) => {
        try {
            await navigator.clipboard.writeText(url);
            toast.success('Link copied to clipboard');
        }
        catch {
            toast.error('Could not copy link');
        }
    };
    if (isLoading) {
        return (<div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <Skeleton className="h-7 w-48 mb-2"/>
            <Skeleton className="h-4 w-72"/>
          </div>
          <Skeleton className="h-10 w-40"/>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-3 space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (<Skeleton key={i} className="h-12 w-full rounded-md"/>))}
          </div>
        </div>
      </div>);
    }
    return (<div className="space-y-6">
      <PageHeader title="HR Contacts" description="Directory of recruiters and HR" actions={<>
            <input ref={csvInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => void importCsv(e.target.files?.[0])} />
            <Button variant="outline" onClick={() => csvInputRef.current?.click()} disabled={importing} className="flex-1 sm:flex-initial">
              <Upload className="h-4 w-4 mr-2"/>
              {importing ? 'Importing…' : 'Import CSV'}
            </Button>
            <Button variant="outline" onClick={exportCsv} disabled={allContacts.length === 0} className="flex-1 sm:flex-initial">
              <Download className="h-4 w-4 mr-2"/>
              Export
            </Button>
            <Button variant="outline" onClick={() => setShareDialogOpen(true)} className="flex-1 sm:flex-initial">
              <Share2 className="h-4 w-4 mr-2"/>
              Share list
            </Button>
            <Button onClick={openCreate} className="flex-1 sm:flex-initial bg-teal-600 hover:bg-teal-700 text-white">
              <Plus className="h-4 w-4 mr-2"/>
              Add HR Contact
            </Button>
          </>}/>

      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input type="search" aria-label="Search contacts" placeholder="Search by company, name, phone or email…" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="h-10 pl-9" />
          </div>
          <Select value={shareableFilter} onChange={(e) => setShareableFilter(e.target.value as 'all' | 'shareable' | 'private')} aria-label="Sharing" className="h-10 sm:w-40">
            <option value="all">Shared + private</option>
            <option value="shareable">Shared only</option>
            <option value="private">Private only</option>
          </Select>
          <Select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'company' | 'recent' | 'followup')} aria-label="Sort by" className="h-10 sm:w-48">
            <option value="company">Sort: Company A–Z</option>
            <option value="followup">Sort: Next follow-up</option>
            <option value="recent">Sort: Recently contacted</option>
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quick filters">
          {([['all', 'All'], ['due', 'Follow-up due'], ['never', 'Never contacted'], ['unlinked', 'No linked jobs']] as const).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={quick === key} onClick={() => setQuick(key)}
              className={cn('min-h-[36px] rounded-full border px-3.5 text-sm font-medium transition-colors', quick === key ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800')}>
              {label}
            </button>
          ))}
          {(searchQuery || shareableFilter !== 'all' || quick !== 'all' || sortBy !== 'company') && (
            <button type="button" onClick={() => { setSearchQuery(''); setShareableFilter('all'); setQuick('all'); setSortBy('company'); }} className="ml-auto text-sm font-medium text-teal-600 hover:underline dark:text-teal-400">Reset</button>
          )}
        </div>
      </div>

      

      {allContacts.length === 0 ? (<Card className="border-dashed border-slate-200 dark:border-slate-800">
          <CardContent className="py-16 text-center">
            <Building2 className="h-12 w-12 mx-auto text-slate-300 dark:text-slate-600 mb-4"/>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">No HR contacts yet</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 max-w-md mx-auto">
              Save company HR details here. When you schedule interviews, you can link one of these contacts.
            </p>
            <Button onClick={openCreate} variant="outline">
              <Plus className="h-4 w-4 mr-2"/>
              Add your first contact
            </Button>
          </CardContent>
        </Card>) : listTotal === 0 ? (
        <Card className="border-dashed border-slate-200 dark:border-slate-800">
          <CardContent className="py-12 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">No contacts match your search or filters.</p>
          </CardContent>
        </Card>
      ) : listTotal > 0 ? (<div className="space-y-3">
          <div className="md:hidden flex flex-col gap-3">
            {hrContacts.map((row) => (<Card key={row._id} className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
                <CardContent className="p-4 sm:p-4 space-y-3">
                  <div className="min-w-0">{dataColumns[0].render(row)}</div>
                  {dataColumns.slice(1).map((col) => (<div key={col.title} className="space-y-1">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{col.title}</p>
                      <div className="text-sm min-w-0 text-slate-800 dark:text-slate-200">{col.render(row)}</div>
                    </div>))}
                  <div className="flex justify-end gap-0.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Button variant="ghost" size="sm" className="h-9 w-9 touch-manipulation p-0 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => setViewing(row)} title="View details" type="button" aria-label="View details">
                      <Eye className="h-4 w-4"/>
                    </Button>
                    <Button variant="ghost" size="sm" className="h-9 w-9 touch-manipulation p-0 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => openEdit(row)} title="Edit" type="button">
                      <Pencil className="h-4 w-4"/>
                    </Button>
                    <Button variant="ghost" size="sm" className="h-9 w-9 touch-manipulation p-0 text-red-600 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-700 focus-visible:opacity-100 group-hover:opacity-100 dark:text-red-400 dark:hover:bg-red-950/30 dark:hover:text-red-300 max-md:opacity-100" onClick={() => setDeleteId(row._id)} title="Delete" type="button">
                      <Trash2 className="h-4 w-4"/>
                    </Button>
                  </div>
                </CardContent>
              </Card>))}
          </div>
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            <table className="w-full min-w-[720px] table-auto border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                  {dataColumns.map((col) => (<th key={col.title} scope="col" className={HR_TH_BASE}>
                      {(col.title === 'Company' || col.title === 'Status') ? (
                        <button type="button" onClick={() => setSortBy(col.title === 'Company' ? 'company' : 'followup')} className="inline-flex min-h-[28px] items-center gap-1 font-semibold hover:text-teal-600 dark:hover:text-teal-400" aria-label={`Sort by ${col.title === 'Company' ? 'company' : 'next follow-up'}`}>
                          {col.title}{(col.title === 'Company' ? sortBy === 'company' : sortBy === 'followup') && <span aria-hidden className="text-teal-600">↓</span>}
                        </button>
                      ) : <span className="block min-w-0">{col.title}</span>}
                    </th>))}
                  <th scope="col" className={HR_ACTIONS_TH_CLASS}>
                    <span className="block min-w-0">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {hrContacts.map((row) => {
                    return (<tr key={row._id} onClick={(e) => { if (!(e.target as HTMLElement).closest('a,button')) setViewing(row); }} className="group cursor-pointer border-b border-slate-100 last:border-0 dark:border-slate-800">
                        {dataColumns.map((col) => (<td key={col.title} className={col.tdClass}>
                            {col.render(row)}
                          </td>))}
                        <td className={HR_ACTIONS_TD_CLASS}>
                          <div className="inline-flex items-center justify-center gap-0.5 leading-none">
                            <Button variant="ghost" size="sm" className="h-9 w-9 touch-manipulation p-0 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => openEdit(row)} title="Edit" type="button">
                              <Pencil className="h-4 w-4"/>
                            </Button>
                            <Button variant="ghost" size="sm" className="h-9 w-9 touch-manipulation p-0 text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/30 dark:hover:text-red-300" onClick={() => setDeleteId(row._id)} title="Delete" type="button">
                              <Trash2 className="h-4 w-4"/>
                            </Button>
                          </div>
                        </td>
                      </tr>);
                })}
              </tbody>
            </table>
          </div>
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/90 px-3 py-3 sm:px-4 dark:border-slate-700 dark:bg-slate-800/50 md:border-0 md:bg-transparent md:px-3 md:py-2 lg:px-4">
            <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between md:gap-6">
              <p className="text-center text-xs leading-snug text-slate-600 dark:text-slate-400 sm:text-sm md:text-left md:leading-normal">
                Showing <span className="font-medium tabular-nums text-slate-800 dark:text-slate-200">{(page - 1) * pageSize + 1}</span>–<span className="font-medium tabular-nums text-slate-800 dark:text-slate-200">{Math.min(page * pageSize, listTotal ?? 0)}</span> of <span className="font-medium tabular-nums text-slate-800 dark:text-slate-200">{listTotal ?? 0}</span>
              </p>
              <div className="flex min-w-0 items-center justify-between gap-2 sm:gap-4 md:justify-end md:gap-5">
                <div className="flex min-w-0 shrink items-center gap-2">
                  <Label htmlFor="hr-page-size" className="text-xs font-medium text-slate-700 dark:text-slate-300 sm:text-sm">
                    Per page
                  </Label>
                  <Select id="hr-page-size" value={String(pageSize)} onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (HR_CONTACTS_PAGE_SIZES.includes(v as HrContactsPageSize)) {
                    setPageSize(v as HrContactsPageSize);
                    setPage(1);
                }
            }} className="h-10 w-[4.25rem] min-h-10 shrink-0 px-2 py-1.5 text-sm sm:w-[4.75rem]">
                    {HR_CONTACTS_PAGE_SIZES.map((n) => (<option key={n} value={n}>
                        {n}
                      </option>))}
                  </Select>
                </div>
                <nav className="flex shrink-0 items-center gap-1 sm:gap-1.5" aria-label="Pagination">
                  <Button type="button" variant="outline" size="sm" className="h-10 w-10 min-h-10 min-w-10 p-0" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label="Previous page">
                    <ChevronLeft className="h-4 w-4"/>
                  </Button>
                  <span className="min-w-[3.25rem] text-center text-xs tabular-nums font-medium text-slate-800 dark:text-slate-200 sm:min-w-[4.5rem] sm:text-sm">
                    {page} / {listTotalPages ?? 1}
                  </span>
                  <Button type="button" variant="outline" size="sm" className="h-10 w-10 min-h-10 min-w-10 p-0" disabled={listTotalPages !== undefined ? page >= listTotalPages : true} onClick={() => setPage((p) => Math.min(listTotalPages ?? 1, p + 1))} aria-label="Next page">
                    <ChevronRight className="h-4 w-4"/>
                  </Button>
                </nav>
              </div>
            </div>
          </div>
        </div>) : null}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen} side="right">
        <DialogContent onClose={() => setDialogOpen(false)} className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DirtyGuard dirty={JSON.stringify(form) !== formSnapshot} />
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit HR contact' : 'Add HR contact'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-5 pt-2">
            {formError && (<p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
                {formError}
              </p>)}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="companyNameSimple">Company</Label>
                <Input id="companyNameSimple" value={form.companyName} onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))} placeholder="e.g. Acme Corp"/>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="companyType">Company type</Label>
                <Select id="companyType" value={form.companyType ?? ''} onChange={(e) => setForm((f) => ({ ...f, companyType: e.target.value }))}>
                  <option value="">Not specified</option>
                  {HR_COMPANY_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  {form.companyType && !HR_COMPANY_TYPE_OPTIONS.some((o) => o.value === form.companyType) && <option value={form.companyType}>{hrCompanyTypeLabel(form.companyType)} (older, pick a type above)</option>}
                </Select>
                {form.companyType && <p className="text-xs text-slate-500 dark:text-slate-400">{HR_COMPANY_TYPE_OPTIONS.find((o) => o.value === form.companyType)?.hint}</p>}
              </div>
              {needsClientName(form.companyType) && (<div className="space-y-2 sm:col-span-2">
                <Label htmlFor="clientName">Client name</Label>
                <Input id="clientName" value={form.intermediaryCompanyName ?? ''} onChange={(e) => setForm((f) => ({ ...f, intermediaryCompanyName: e.target.value }))} placeholder="The company this role is for, e.g. Google"/>
                <p className="text-xs text-slate-500 dark:text-slate-400">The company you would actually work for.</p>
              </div>)}
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="hrName">HR / Recruiter Name</Label>
                <Input id="hrName" value={form.hrName} onChange={(e) => setForm((f) => ({ ...f, hrName: e.target.value }))} placeholder="Jane Doe"/>
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: normalizePhoneDigits(e.target.value).slice(0, 10) }))} placeholder="9876543210" inputMode="numeric" autoComplete="tel" maxLength={10}/>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="hr@company.com"/>
              </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="noticePeriodLwdNote" className="flex items-center gap-2">
                <StickyNote className="h-4 w-4 text-teal-600 dark:text-teal-400"/>
                Notes
              </Label>
              <Textarea id="noticePeriodLwdNote" value={form.noticePeriodLwdNote ?? ''} onChange={(e) => setForm((f) => ({ ...f, noticePeriodLwdNote: e.target.value }))} placeholder="e.g. Told them I’m on 2 months NP, LWD 15 May; or immediate joiner; or serving notice…" rows={4} className="min-h-[96px] resize-y" maxLength={5000}/>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                {(form.noticePeriodLwdNote ?? '').length}/5000
              </p>
            </div>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-3">
              <div className="space-y-0.5 min-w-0">
                <Label htmlFor="shareable" className="text-sm font-medium">
                  Include in shared list
                </Label>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  When your public link is enabled, only contacts with this on are visible.
                </p>
              </div>
              <button
                id="shareable"
                type="button"
                role="switch"
                aria-label="Include in shared list"
                aria-checked={form.shareable ?? true}
                onClick={() => setForm((f) => ({ ...f, shareable: !(f.shareable ?? true) }))}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40',
                  (form.shareable ?? true) ? 'bg-teal-600' : 'bg-slate-200 dark:bg-slate-700',
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition-transform',
                    (form.shareable ?? true) ? 'translate-x-5' : 'translate-x-0',
                  )}
                />
              </button>
            </div>
            <DialogFooter className="mt-auto flex flex-col-reverse justify-end gap-2 pt-4 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving} className="bg-teal-600 hover:bg-teal-700 text-white">
                {isSaving ? 'Saving…' : editing ? 'Save changes' : 'Add contact'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewing} onOpenChange={(open) => !open && setViewing(null)} side="right">
        <DialogContent onClose={() => setViewing(null)} className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center gap-3 pr-10">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-100 text-base font-semibold text-teal-800 dark:bg-teal-900/40 dark:text-teal-200">{(viewing?.hrName?.trim() || viewing?.companyName?.trim() || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>
              <div className="min-w-0">
                <DialogTitle className="truncate">{viewing?.hrName?.trim() || 'HR contact'}</DialogTitle>
                <p className="truncate text-sm text-muted-foreground">{viewing?.companyName?.trim() || 'No company'}{hrCompanyTypeLabel(viewing?.companyType) ? ` · ${hrCompanyTypeLabel(viewing?.companyType)}` : ''}{viewing?.intermediaryCompanyName?.trim() ? ` · for ${viewing.intermediaryCompanyName.trim()}` : ''}</p>
              </div>
            </div>

          </DialogHeader>
          <div className="flex-1">{viewing && <HrContactPanel contact={allContacts.find((c) => c._id === viewing._id) ?? viewing} />}</div>
          <DialogFooter className="flex items-center justify-between gap-3">
            <Button type="button" variant="ghost" onClick={() => setViewing(null)}>Close</Button>
            {viewing && <Button type="button" className="gap-2" onClick={() => { const row = viewing; setViewing(null); openEdit(row); }}><Pencil className="h-4 w-4" />Edit contact</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
        <DialogContent onClose={() => setShareDialogOpen(false)} className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Share HR contacts</DialogTitle>
            <DialogDescription>
              Anyone with the link can view contacts marked as shareable, without signing in. You can disable the link anytime.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            {isShareLoading ? (
              <Skeleton className="h-10 w-full" />
            ) : share.enabled ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="share-url">Public link</Label>
                  <div className="flex gap-2">
                    <Input id="share-url" readOnly value={share.shareUrl} className="font-mono text-xs sm:text-sm" />
                    <Button type="button" variant="outline" size="icon" className="shrink-0" onClick={() => copyShareUrl(share.shareUrl)} aria-label="Copy link">
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-lg px-3 py-2">
                  Only contacts with &quot;Include in shared list&quot; enabled are visible. Phone numbers and emails are shown to anyone with the link.
                </p>
                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setShareDialogOpen(false)}>
                    Close
                  </Button>
                  {confirmRevoke ? (<>
                    <span className="mr-auto self-center text-sm text-slate-600 dark:text-slate-300">Anyone with the link loses access.</span>
                    <Button type="button" variant="ghost" onClick={() => setConfirmRevoke(false)}>Keep link</Button>
                    <Button type="button" variant="destructive" disabled={isRevoking} onClick={async () => { await revokeShare(); setConfirmRevoke(false); }}>
                      {isRevoking ? 'Disabling…' : 'Yes, disable'}
                    </Button>
                  </>) : (
                  <Button type="button" variant="destructive" onClick={() => setConfirmRevoke(true)}>
                    <Link2Off className="h-4 w-4 mr-2" />
                    Disable link
                  </Button>)}
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Create a public link to share contacts you have marked as shareable.
                </p>
                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setShareDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="button" className="bg-teal-600 hover:bg-teal-700 text-white" disabled={isEnabling} onClick={async () => {
                    await enableShare();
                  }}>
                    <Share2 className="h-4 w-4 mr-2" />
                    {isEnabling ? 'Creating…' : 'Create public link'}
                  </Button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent onClose={() => setDeleteId(null)}>
          <DialogHeader>
            <DialogTitle>Delete HR contact?</DialogTitle>
            <DialogDescription>
              Interviews linked to this contact will no longer show the HR details. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 mt-4">
            <Button type="button" variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={confirmDelete} disabled={isDeleting}>
              {isDeleting ? 'Deleting…' : 'Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>);
}
