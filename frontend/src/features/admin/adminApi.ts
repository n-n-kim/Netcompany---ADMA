import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { http } from '@/lib/axios';
import type { Club, Pagination, RoleName } from '@/types/planning';

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  roleName: RoleName;
  clubId: string | null;
  clubName: string | null;
  isActive: boolean;
  googleLinked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserFilters {
  page: number;
  limit?: number;
  search?: string;
  roleName?: RoleName;
  clubId?: string;
  isActive?: boolean;
}

export interface UpdateManagedUser {
  id: string;
  roleName?: RoleName;
  clubId?: string | null;
  isActive?: boolean;
}

export interface PermissionRole {
  role: RoleName;
  permissions: string[];
}

export interface SystemConfiguration {
  accountProvisioning: string;
  clubScopedRoles: RoleName[];
  globalRoles: RoleName[];
  authentication: {
    password: boolean;
    google: boolean;
    refreshSessions: boolean;
    passwordReset: boolean;
  };
}

const clean = (value: object) => Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined && item !== ''));

export const adminKeys = {
  all: ['admin'] as const,
  users: (filters: AdminUserFilters) => [...adminKeys.all, 'users', filters] as const,
  clubs: () => [...adminKeys.all, 'clubs'] as const,
  permissions: () => [...adminKeys.all, 'permissions'] as const,
  configuration: () => [...adminKeys.all, 'configuration'] as const,
};

export const adminApi = {
  users: (filters: AdminUserFilters) =>
    http.get('/admin/users', { params: clean(filters) }).then((response) => ({
      rows: response.data.data.users as ManagedUser[],
      pagination: response.data.metadata.pagination as Pagination,
    })),
  updateUser: ({ id, ...body }: UpdateManagedUser) =>
    http.patch(`/admin/users/${id}`, body).then((response) => response.data.data.user as ManagedUser),
  clubs: () => http.get('/clubs', { params: { limit: 50 } }).then((response) => response.data.data.clubList as Club[]),
  permissions: () => http.get('/admin/permissions').then((response) => response.data.data.roles as PermissionRole[]),
  configuration: () => http.get('/admin/configuration').then((response) => response.data.data.configuration as SystemConfiguration),
};

export const useManagedUsers = (filters: AdminUserFilters) => useQuery({
  queryKey: adminKeys.users(filters),
  queryFn: () => adminApi.users(filters),
  placeholderData: keepPreviousData,
});

export const useAdminClubs = () => useQuery({ queryKey: adminKeys.clubs(), queryFn: adminApi.clubs, staleTime: 300_000 });
export const usePermissionMatrix = () => useQuery({ queryKey: adminKeys.permissions(), queryFn: adminApi.permissions, staleTime: 300_000 });
export const useSystemConfiguration = () => useQuery({ queryKey: adminKeys.configuration(), queryFn: adminApi.configuration, staleTime: 300_000 });

export function useUpdateManagedUser() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: adminApi.updateUser,
    onSuccess: () => client.invalidateQueries({ queryKey: adminKeys.all }),
  });
}
