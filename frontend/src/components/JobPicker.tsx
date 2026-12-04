import api from '../lib/api';
import { Job } from '../types';
import RemotePicker from './RemotePicker';

const fetchJobs = async (params: { q?: string; id?: string }): Promise<Job[]> => (await api.get('/jobs', { params })).data?.jobs ?? [];

export default function JobPicker({ id, value, onChange, error }: { id?: string; value: string; onChange: (id: string) => void; error?: boolean }) {
    return (<RemotePicker<Job> id={id} value={value} onChange={onChange} error={error} scope="job-picker" fetcher={fetchJobs} getId={(j) => j._id}
      getLabel={(j) => `${j.companyName} - ${j.role}`} getSub={(j) => j.location ?? ''}
      placeholder="Search by company or role" clearLabel="Clear job" />);
}
