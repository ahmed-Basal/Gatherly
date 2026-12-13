'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AccountUser, Role } from '@/core/api/types';

export function useSession() {
  const queryClient = useQueryClient();

  const query = useQuery<AccountUser | null>({
    queryKey: ['auth', 'session'],
    queryFn: async () => {
      const res = await fetch('/api/auth/session', { cache: 'no-store' });
      if (!res.ok) return null;
      const json = (await res.json()) as { data?: { user: AccountUser | null } };
      return json.data?.user ?? null;
    },
    staleTime: 60_000,
  });

  const user = query.data ?? null;

  const hasRole = (...roles: Role[]): boolean =>
    Boolean(user && roles.some((r) => user.roles.includes(r)));

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    queryClient.setQueryData(['auth', 'session'], null);
    await queryClient.invalidateQueries();
  };

  return {
    user,
    isLoading: query.isLoading,
    isAuthenticated: Boolean(user),
    hasRole,
    logout,
    refetch: query.refetch,
  };
}
