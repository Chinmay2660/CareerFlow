import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import api from '../lib/api';
import { HR_CONTACTS_QUERY_KEY } from './useHrContacts';

/** Contact conversation log + follow-up date (each call refreshes the contacts list). */
export function useContactFollowUp() {
    const queryClient = useQueryClient();
    const refresh = () => queryClient.invalidateQueries({ queryKey: HR_CONTACTS_QUERY_KEY });
    const onError = () => { toast.error('Could not save', { description: 'Please try again.' }); };
    const addLog = useMutation({
        mutationFn: (v: { id: string; type: string; note: string; nextFollowUpAt?: string }) => api.post(`/hr-contacts/${v.id}/log`, v),
        onSuccess: refresh, onError,
    });
    const deleteLog = useMutation({
        mutationFn: (v: { id: string; logId: string }) => api.delete(`/hr-contacts/${v.id}/log/${v.logId}`),
        onSuccess: refresh, onError,
    });
    const setFollowUp = useMutation({
        mutationFn: (v: { id: string; nextFollowUpAt: string | null }) => api.patch(`/hr-contacts/${v.id}/follow-up`, { nextFollowUpAt: v.nextFollowUpAt }),
        onSuccess: refresh, onError,
    });
    return { addLog: addLog.mutate, isLogging: addLog.isPending, deleteLog: deleteLog.mutate, setFollowUp: setFollowUp.mutate };
}
