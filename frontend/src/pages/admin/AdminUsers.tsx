import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { USERS, CLUBS, ROLES as ROLE_LIST } from '../../data/mock';
import { PageHeader, Button, SearchInput, Select, FilterBar, Card, Table, Tr, Td, Badge, Modal, Input } from '../../components/ui';

type UserRecord = typeof USERS[0];

export default function AdminUsers() {
  const { toast } = useApp();
  const [users, setUsers] = useState<UserRecord[]>(USERS);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState<{ open: boolean; user: UserRecord | null }>({ open: false, user: null });
  const [form, setForm] = useState({ name: '', email: '', role: 'club_owner', club: '', status: 'Active' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = users.filter(u =>
    (u.name.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase())) &&
    (!roleFilter || u.role === roleFilter) &&
    (!statusFilter || u.status === statusFilter)
  );

  const needsClub = (role: string) => role === 'club_owner' || role === 'contributor';

  const openAdd = () => {
    setForm({ name: '', email: '', role: 'club_owner', club: '', status: 'Active' });
    setErrors({});
    setModal({ open: true, user: null });
  };

  const openEdit = (user: UserRecord) => {
    setForm({ name: user.name, email: user.email, role: user.role, club: user.club ?? '', status: user.status });
    setErrors({});
    setModal({ open: true, user });
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Full name is required';
    if (!form.email.trim()) e.email = 'Email is required';
    if (needsClub(form.role) && !form.club) e.club = 'Club is required for this role';
    return e;
  };

  const handleSave = () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    if (modal.user) {
      setUsers(prev => prev.map(u => u.id === modal.user!.id ? { ...u, ...form, role: form.role as UserRecord['role'], club: form.club || null } : u));
      toast('User updated');
    } else {
      setUsers(prev => [...prev, { id: `u${Date.now()}`, ...form, role: form.role as UserRecord['role'], club: form.club || null, lastLogin: '—' }]);
      toast('User created');
    }
    setModal({ open: false, user: null });
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Administration' }, { label: 'Manage Users' }]}
        title="Manage Users"
        subtitle="Manage system users, roles, and club assignments"
        action={<Button variant="primary" onClick={openAdd}>+ Add User</Button>}
      />
      <Card>
        <div className="p-4 border-b border-gray-100">
          <FilterBar>
            <SearchInput value={search} onChange={setSearch} placeholder="Search by name or email..." />
            <Select
              options={ROLE_LIST.map(r => ({ value: r.value, label: r.label }))}
              placeholder="All roles"
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
            />
            <Select
              options={[{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]}
              placeholder="All statuses"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            />
          </FilterBar>
        </div>
        <Table headers={['User', 'Email', 'Role', 'Club', 'Status', 'Last Login', 'Actions']}>
          {filtered.map(user => (
            <Tr key={user.id}>
              <Td><span className="font-medium text-slate-800">{user.name}</span></Td>
              <Td><span className="text-slate-500">{user.email}</span></Td>
              <Td><span className="text-sm">{ROLE_LIST.find(r => r.value === user.role)?.label ?? user.role}</span></Td>
              <Td>{user.club ?? <span className="text-slate-400">—</span>}</Td>
              <Td><Badge status={user.status} /></Td>
              <Td><span className="text-slate-500 text-xs">{user.lastLogin}</span></Td>
              <Td>
                <button onClick={() => openEdit(user)} className="text-xs text-blue-600 hover:underline font-medium">Edit</button>
              </Td>
            </Tr>
          ))}
        </Table>
      </Card>

      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false, user: null })}
        title={modal.user ? 'Edit User' : 'Add User'}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModal({ open: false, user: null })}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>Save</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input label="Full Name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} error={errors.name} />
          <Input label="Email" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} error={errors.email} />
          <Select
            label="Role"
            value={form.role}
            onChange={e => setForm(f => ({ ...f, role: e.target.value, club: '' }))}
            options={ROLE_LIST.map(r => ({ value: r.value, label: r.label }))}
          />
          {needsClub(form.role) && (
            <Select
              label="Club"
              value={form.club}
              onChange={e => setForm(f => ({ ...f, club: e.target.value }))}
              options={CLUBS.map(c => ({ value: c.name, label: c.name }))}
              placeholder="Select club"
              error={errors.club}
            />
          )}
          <Select
            label="Status"
            value={form.status}
            onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
            options={[{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]}
          />
        </div>
      </Modal>
    </div>
  );
}
