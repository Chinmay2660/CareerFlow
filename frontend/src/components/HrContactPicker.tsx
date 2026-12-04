import api from '../lib/api';
import { formatHrContactCompanyDisplay } from '../lib/hrContactDisplay';
import { HrContactRecord } from '../types';
import RemotePicker from './RemotePicker';

const fetchContacts = async (params: { q?: string; id?: string }): Promise<HrContactRecord[]> => (await api.get('/hr-contacts', { params })).data?.hrContacts ?? [];

export default function HrContactPicker({ id, value, onChange }: { id?: string; value: string; onChange: (id: string) => void }) {
    return (<RemotePicker<HrContactRecord> id={id} value={value} onChange={onChange} scope="hr-contacts" fetcher={fetchContacts} getId={(h) => h._id}
      getLabel={(h) => `${formatHrContactCompanyDisplay(h)} — ${h.hrName?.trim() || '—'}`}
      getSub={(h) => [formatHrContactCompanyDisplay(h), h.phone, h.email].filter(Boolean).join(' · ')}
      placeholder="Search by company, name, phone or email" clearLabel="Clear HR contact" />);
}
