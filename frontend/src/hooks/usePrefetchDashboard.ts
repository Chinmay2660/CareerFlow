import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { columnsQueryOptions } from './useColumns';
import { jobsQueryOptions } from './useJobs';
import { resumesQueryOptions } from './useResumes';
import { allInterviewsQueryOptions } from './useAllInterviews';
import { HR_CONTACTS_QUERY_KEY } from './useHrContacts';
import api from '../lib/api';
import { bindCacheToUser } from '../lib/queryPersist';
import { warmAppRoutes } from '../lib/pwa';

export const usePrefetchDashboard = () => {
    const queryClient = useQueryClient();
    const user = useAuthStore((s) => s.user);
    useEffect(() => {
        if (!user) {
            return;
        }
        void bindCacheToUser(queryClient, user._id);
        warmAppRoutes();
        const columnsState = queryClient.getQueryState(columnsQueryOptions.queryKey);
        if (columnsState?.fetchStatus !== 'fetching' && columnsState?.data === undefined) {
            void queryClient.prefetchQuery(columnsQueryOptions);
        }
        const jobsState = queryClient.getQueryState(jobsQueryOptions.queryKey);
        if (jobsState?.fetchStatus !== 'fetching' && jobsState?.data === undefined) {
            void queryClient.prefetchQuery(jobsQueryOptions);
        }
        // the dashboard shows interviews and recruiter follow-ups, so load those up front too
        if (queryClient.getQueryState(allInterviewsQueryOptions.queryKey)?.data === undefined) void queryClient.prefetchQuery(allInterviewsQueryOptions);
        const hrKey = [...HR_CONTACTS_QUERY_KEY, 'all'];
        if (queryClient.getQueryState(hrKey)?.data === undefined) {
            void queryClient.prefetchQuery({ queryKey: hrKey, queryFn: async () => (await api.get('/hr-contacts', { params: { all: 'true' } })).data?.hrContacts ?? [], staleTime: 2 * 60 * 1000 });
        }
        const resumesState = queryClient.getQueryState(resumesQueryOptions.queryKey);
        if (resumesState?.fetchStatus !== 'fetching' && resumesState?.data === undefined) {
            void queryClient.prefetchQuery(resumesQueryOptions);
        }
    }, [user, queryClient]);
};
