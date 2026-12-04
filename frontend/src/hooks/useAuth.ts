import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useAuthStore } from '../store/useAuthStore';
import { User } from '../types';
import { getApiBaseUrl } from '../lib/apiBase';
import { clearPersistedSession, commitLoggedInUser } from '../lib/sessionStorage';
import { clearQueryCache } from '../lib/queryPersist';

export const useAuth = () => {
    const { setUser } = useAuthStore();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const { data: user, isPending, isFetched, isError } = useQuery<User | null>({
        queryKey: ['auth', 'me'],
        queryFn: async () => {
            try {
                const response = await api.get('/auth/me');
                return response?.data?.user ?? null;
            } catch (error: any) {
                if (error?.response?.status === 401) return null;
                throw error;
            }
        },
        staleTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false,
        retry: false,
    });

    useEffect(() => {
        setUser(user ?? null);
    }, [user, setUser]);

    const loginWithGoogle = (returnTo?: string) => {
        const base = `${getApiBaseUrl()}/auth/google`;
        window.location.href = returnTo ? `${base}?returnTo=${encodeURIComponent(returnTo)}` : base;
    };

    const loginWithCode = async (username: string, code: string) => {
        const response = await api.post('/auth/login', { username, code });
        const loggedInUser = response.data.user as User;
        await commitLoggedInUser(queryClient, loggedInUser, response.data.session);
        return loggedInUser;
    };

    const registerWithCode = async (payload: { username: string; name: string; code: string }) => {
        const response = await api.post('/auth/register', payload);
        const registeredUser = response.data.user as User;
        await commitLoggedInUser(queryClient, registeredUser, response.data.session);
        return registeredUser;
    };

    const loginAsGuest = async () => {
        const response = await api.post('/auth/guest');
        const guestUser = response.data.user as User;
        await commitLoggedInUser(queryClient, guestUser, response.data.session);
        return guestUser;
    };

    const logoutMutation = useMutation({
        mutationFn: async () => {
            try {
                await api.post('/auth/logout');
            }
            catch (error: any) {
                const errorMessage = error?.response?.data?.error ?? error?.message;
                if (errorMessage) {
                    toast.error('Logout error', { description: errorMessage });
                }
            }
        },
        onSuccess: () => {
            clearPersistedSession();
            useAuthStore.getState().logout();
            void clearQueryCache(queryClient);
            navigate('/', { replace: true });
        },
    });

    return {
        user: user ?? null,
        isLoading: isPending,
        isFetched: isFetched || isError,
        loginWithGoogle,
        loginWithCode,
        registerWithCode,
        loginAsGuest,
        logout: logoutMutation.mutate,
    };
};
