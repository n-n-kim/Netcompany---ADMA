import { useMemo, useState } from 'react';
import { Check, KeyRound, Pencil, Search, ShieldCheck, UserCog, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  type ManagedUser,
  useAdminClubs,
  useManagedUsers,
  usePermissionMatrix,
  useSystemConfiguration,
  useUpdateManagedUser,
} from '@/features/admin';
import { Button, Card, EmptyBlock, ErrorBlock, LoadingBlock, Modal, PaginationBar, Pill, inputClass } from '@/components/common/kit';
import type { RoleName } from '@/types/planning';
import { apiErrorMessage } from '@/utils/api-error';

const ROLES: RoleName[] = ['SYSTEM_ADMIN', 'CHAIRMAN', 'FINANCIAL_CONTROLLER', 'CLUB_OWNER', 'CONTRIBUTOR'];
const CLUB_ROLES: RoleName[] = ['CLUB_OWNER', 'CONTRIBUTOR'];
const roleLabel = (role: RoleName) => role.split('_').map((part) => part[0] + part.slice(1).toLowerCase()).join(' ');

type View = 'users' | 'permissions';

export default function UserManagementPage() {
  const [view, setView] = useState<View>('users');
  const [page, setPage] = useState(1);
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [roleName, setRoleName] = useState<RoleName | ''>('');
  const [clubId, setClubId] = useState('');
  const [active, setActive] = useState<'all' | 'active' | 'inactive'>('all');
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const filters = useMemo(() => ({
    page,
    limit: 10,
    search: search || undefined,
    roleName: roleName || undefined,
    clubId: clubId || undefined,
    isActive: active === 'all' ? undefined : active === 'active',
  }), [page, search, roleName, clubId, active]);
  const users = useManagedUsers(filters);
  const clubs = useAdminClubs();
  const permissions = usePermissionMatrix();
  const configuration = useSystemConfiguration();

  const applySearch = () => {
    setPage(1);
    setSearch(draftSearch.trim());
  };

  return (
    <div className="flex flex-col gap-4 pb-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[12px] text-text-muted">System Administration</p>
          <h1 className="mt-1 text-[24px] font-bold text-text-primary">Users & Permissions</h1>
          <p className="mt-1 text-[13px] text-text-muted">Provision access, assign club scope and review the permission model.</p>
        </div>
        <div className="flex rounded-md border border-[#E2E8F0] bg-white p-1">
          <ViewButton active={view === 'users'} onClick={() => setView('users')}><Users size={14} /> Users</ViewButton>
          <ViewButton active={view === 'permissions'} onClick={() => setView('permissions')}><ShieldCheck size={14} /> Permissions</ViewButton>
        </div>
      </header>

      {view === 'users' ? (
        <Card>
          <div className="flex flex-wrap items-end gap-3 border-b border-[#EDF2F7] p-4">
            <label className="min-w-60 flex-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
              Search
              <div className="relative mt-1">
                <Search size={14} className="absolute left-3 top-2.5 text-text-muted" />
                <input
                  value={draftSearch}
                  onChange={(event) => setDraftSearch(event.target.value)}
                  onKeyDown={(event) => event.key === 'Enter' && applySearch()}
                  placeholder="Name or email"
                  className={`${inputClass} pl-9`}
                />
              </div>
            </label>
            <Filter label="Role">
              <select value={roleName} onChange={(event) => { setRoleName(event.target.value as RoleName | ''); setPage(1); }} className={inputClass}>
                <option value="">All roles</option>
                {ROLES.map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}
              </select>
            </Filter>
            <Filter label="Club">
              <select value={clubId} onChange={(event) => { setClubId(event.target.value); setPage(1); }} className={inputClass}>
                <option value="">All clubs</option>
                {clubs.data?.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}
              </select>
            </Filter>
            <Filter label="Account status">
              <select value={active} onChange={(event) => { setActive(event.target.value as typeof active); setPage(1); }} className={inputClass}>
                <option value="all">All accounts</option><option value="active">Active</option><option value="inactive">Inactive</option>
              </select>
            </Filter>
            <Button onClick={applySearch}>Apply</Button>
          </div>

          {users.isLoading ? <LoadingBlock label="Loading users…" /> : users.isError ? (
            <ErrorBlock message={apiErrorMessage(users.error, 'Users could not be loaded.')} onRetry={() => users.refetch()} />
          ) : users.data?.rows.length ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left text-[12px]">
                  <thead className="bg-[#F7FAFC] text-[10px] uppercase tracking-wide text-text-muted">
                    <tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Club scope</th><th className="px-4 py-3">Login</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2F7]">
                    {users.data.rows.map((user) => (
                      <tr key={user.id} className="hover:bg-[#FAFCFC]">
                        <td className="px-4 py-3"><p className="font-semibold text-text-primary">{user.name}</p><p className="text-text-muted">{user.email}</p></td>
                        <td className="px-4 py-3"><Pill tone={user.roleName === 'SYSTEM_ADMIN' ? 'purple' : 'blue'}>{roleLabel(user.roleName)}</Pill></td>
                        <td className="px-4 py-3">{user.clubName ?? <span className="text-text-muted">Global scope</span>}</td>
                        <td className="px-4 py-3"><span className="inline-flex items-center gap-1 text-text-muted"><KeyRound size={13} /> Password{user.googleLinked ? ' + Google' : ''}</span></td>
                        <td className="px-4 py-3"><Pill tone={user.isActive ? 'green' : 'gray'}>{user.isActive ? 'Active' : 'Inactive'}</Pill></td>
                        <td className="px-4 py-3 text-right"><Button size="sm" variant="outline" onClick={() => setEditing(user)}><Pencil size={13} /> Manage</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar pagination={users.data.pagination} noun="users" onPageChange={setPage} />
            </>
          ) : <EmptyBlock title="No users match these filters" hint="Clear a filter or search for a different account." />}
        </Card>
      ) : (
        <PermissionView permissions={permissions.data ?? []} configuration={configuration.data} loading={permissions.isLoading || configuration.isLoading} />
      )}

      {editing && <EditUserModal user={editing} clubs={clubs.data ?? []} onClose={() => setEditing(null)} />}
    </div>
  );
}

function EditUserModal({ user, clubs, onClose }: { user: ManagedUser; clubs: Array<{ id: string; name: string }>; onClose: () => void }) {
  const [roleName, setRoleName] = useState(user.roleName);
  const [clubId, setClubId] = useState(user.clubId ?? '');
  const [isActive, setIsActive] = useState(user.isActive);
  const update = useUpdateManagedUser();
  const clubScoped = CLUB_ROLES.includes(roleName);
  const save = () => {
    if (clubScoped && !clubId) return toast.error('Select a club for this role.');
    update.mutate(
      { id: user.id, roleName, clubId: clubScoped ? clubId : null, isActive },
      {
        onSuccess: () => { toast.success('User access updated.'); onClose(); },
        onError: (error) => toast.error(apiErrorMessage(error, 'User could not be updated.')),
      },
    );
  };
  return (
    <Modal
      title={`Manage ${user.name}`}
      icon={<UserCog size={17} />}
      onClose={onClose}
      footer={<><span className="flex-1" /><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save} disabled={update.isPending}>Save access</Button></>}
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="rounded-md bg-[#F7FAFC] p-3 text-[12px]"><p className="font-semibold">{user.email}</p><p className="mt-1 text-text-muted">Role changes take effect on the next authenticated request.</p></div>
        <Filter label="Role"><select value={roleName} onChange={(event) => setRoleName(event.target.value as RoleName)} className={inputClass}>{ROLES.map((role) => <option key={role} value={role}>{roleLabel(role)}</option>)}</select></Filter>
        {clubScoped && <Filter label="Assigned club"><select value={clubId} onChange={(event) => setClubId(event.target.value)} className={inputClass}><option value="">Select a club</option>{clubs.map((club) => <option key={club.id} value={club.id}>{club.name}</option>)}</select></Filter>}
        <label className="flex items-center justify-between rounded-md border border-[#E2E8F0] p-3 text-[13px]">
          <span><b>Account active</b><span className="block text-[11px] text-text-muted">Inactive users cannot sign in or refresh sessions.</span></span>
          <button type="button" aria-pressed={isActive} onClick={() => setIsActive((value) => !value)} className={`relative h-6 w-11 rounded-full transition-colors ${isActive ? 'bg-[#2F855A]' : 'bg-[#CBD5E0]'}`}><span className={`absolute top-1 size-4 rounded-full bg-white transition-all ${isActive ? 'left-6' : 'left-1'}`} /></button>
        </label>
      </div>
    </Modal>
  );
}

function PermissionView({ permissions, configuration, loading }: { permissions: Array<{ role: RoleName; permissions: string[] }>; configuration?: { accountProvisioning: string; authentication: Record<string, boolean> }; loading: boolean }) {
  if (loading) return <Card><LoadingBlock label="Loading permission model…" /></Card>;
  const allPermissions = [...new Set(permissions.flatMap((entry) => entry.permissions))];
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
      <Card className="overflow-hidden">
        <div className="border-b border-[#EDF2F7] px-5 py-4"><h2 className="font-bold">Permission matrix</h2><p className="text-[12px] text-text-muted">Server-enforced permissions by role.</p></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-[11px]"><thead className="bg-[#F7FAFC]"><tr><th className="px-4 py-3 text-left">Permission</th>{permissions.map((entry) => <th key={entry.role} className="px-3 py-3 text-center">{roleLabel(entry.role)}</th>)}</tr></thead><tbody className="divide-y divide-[#EDF2F7]">{allPermissions.map((permission) => <tr key={permission}><td className="px-4 py-2 font-mono">{permission}</td>{permissions.map((entry) => <td key={entry.role} className="px-3 py-2 text-center">{entry.permissions.includes(permission) ? <Check size={15} className="mx-auto text-[#2F855A]" /> : <X size={14} className="mx-auto text-[#CBD5E0]" />}</td>)}</tr>)}</tbody></table></div>
      </Card>
      <Card className="h-fit p-5"><h2 className="font-bold">Security configuration</h2><p className="mt-1 text-[12px] text-text-muted">Provisioning: {configuration?.accountProvisioning ?? 'ADMIN_MANAGED'}</p><div className="mt-4 space-y-2">{Object.entries(configuration?.authentication ?? {}).map(([name, enabled]) => <div key={name} className="flex items-center justify-between rounded border border-[#EDF2F7] px-3 py-2 text-[12px]"><span>{name.replace(/([A-Z])/g, ' $1')}</span><Pill tone={enabled ? 'green' : 'gray'}>{enabled ? 'Enabled' : 'Disabled'}</Pill></div>)}</div></Card>
    </div>
  );
}

function ViewButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-[12px] font-semibold ${active ? 'bg-[#103633] text-white' : 'text-text-muted hover:bg-[#EDF2F7]'}`}>{children}</button>;
}

function Filter({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="min-w-36 text-[11px] font-semibold uppercase tracking-wide text-text-muted">{label}<div className="mt-1 font-normal normal-case tracking-normal text-text-primary">{children}</div></label>;
}
