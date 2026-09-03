import { useEffect, useState } from 'react';
import { clubsApi, usesClubsApi, type Club, type ClubInput, type ClubPaginationMeta, type ClubStatus } from '../../api/clubs';
import { useApp } from '../../context/AppContext';
import { CLUBS } from '../../data/mock';
import { getApiErrorMessage, getApiValidationMessages } from '../../lib/api';
import { PageHeader, Button, SearchInput, Select, FilterBar, Card, Table, Tr, Td, Badge, Modal, Input, Textarea, Alert, Pagination } from '../../components/ui';

const PER_PAGE = 10;

const MOCK_CLUBS: Club[] = CLUBS.map(club => ({
  ...club,
  status: club.status === 'Inactive' ? 'Inactive' : 'Active',
}));

const EMPTY_FORM: ClubInput = {
  name: '',
  code: '',
  description: '',
  status: 'Active',
};

interface StatusConfirmation {
  open: boolean;
  club: Club | null;
  status: ClubStatus;
}

function mapClubFieldErrors(messages: string[]) {
  const fieldErrors: Record<string, string> = {};

  for (const message of messages) {
    const normalized = message.toLowerCase();
    if (normalized.includes('description')) fieldErrors.description ??= message;
    else if (normalized.includes('code')) fieldErrors.code ??= message;
    else if (normalized.includes('name')) fieldErrors.name ??= message;
  }

  return fieldErrors;
}

export default function AdminClubs() {
  const { toast } = useApp();
  const [clubs, setClubs] = useState<Club[]>(usesClubsApi ? [] : MOCK_CLUBS);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | ClubStatus>('');
  const [page, setPage] = useState(1);
  const [apiPagination, setApiPagination] = useState<ClubPaginationMeta>({
    page: 1,
    limit: PER_PAGE,
    total: 0,
    totalPages: 0,
  });
  const [modal, setModal] = useState<{ open: boolean; club: Club | null }>({ open: false, club: null });
  const [confirm, setConfirm] = useState<StatusConfirmation>({ open: false, club: null, status: 'Inactive' });
  const [form, setForm] = useState<ClubInput>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(usesClubsApi);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!usesClubsApi) return;

    const controller = new AbortController();

    async function loadClubs() {
      setLoading(true);
      setLoadError(null);

      try {
        const result = await clubsApi.list({
          search: debouncedSearch,
          status: statusFilter || undefined,
          page,
          limit: PER_PAGE,
        }, controller.signal);

        if (result.meta.totalPages > 0 && page > result.meta.totalPages) {
          setPage(result.meta.totalPages);
          return;
        }

        setClubs(result.data);
        setApiPagination(result.meta);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setLoadError(getApiErrorMessage(error, 'Unable to load clubs.'));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadClubs();
    return () => controller.abort();
  }, [debouncedSearch, page, reloadToken, statusFilter]);

  const mockFiltered = clubs.filter(c =>
    (c.name.toLowerCase().includes(debouncedSearch.toLowerCase()) || c.code.toLowerCase().includes(debouncedSearch.toLowerCase())) &&
    (!statusFilter || c.status === statusFilter)
  );

  const mockPagination: ClubPaginationMeta = {
    page,
    limit: PER_PAGE,
    total: mockFiltered.length,
    totalPages: Math.ceil(mockFiltered.length / PER_PAGE),
  };
  const pagination = usesClubsApi ? apiPagination : mockPagination;
  const visibleClubs = usesClubsApi
    ? clubs
    : mockFiltered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  useEffect(() => {
    if (usesClubsApi) return;
    const lastPage = Math.max(1, mockPagination.totalPages);
    if (page > lastPage) setPage(lastPage);
  }, [mockPagination.totalPages, page]);

  const saving = pendingAction === 'save';
  const anyActionPending = pendingAction !== null;

  const closeModal = () => {
    if (saving) return;
    setModal({ open: false, club: null });
    setActionError(null);
  };

  const closeConfirmation = () => {
    if (confirm.club && pendingAction === `status:${confirm.club.id}`) return;
    setConfirm({ open: false, club: null, status: 'Inactive' });
    setActionError(null);
  };

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setErrors({});
    setActionError(null);
    setModal({ open: true, club: null });
  };

  const openEdit = (club: Club) => {
    setForm({ name: club.name, code: club.code, description: club.description, status: club.status });
    setErrors({});
    setActionError(null);
    setModal({ open: true, club });
  };

  const updateFormField = <K extends keyof ClubInput>(field: K, value: ClubInput[K]) => {
    setForm(current => ({ ...current, [field]: value }));
    setErrors(current => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const validate = () => {
    const e: Record<string, string> = {};
    const name = form.name.trim();
    const code = form.code.trim().toUpperCase();
    const description = form.description.trim();

    if (!name) e.name = 'Club name is required';
    else if (name.length < 2 || name.length > 120) e.name = 'Club name must be between 2 and 120 characters';

    if (!code) e.code = 'Club code is required';
    else if (code.length < 2 || code.length > 12) e.code = 'Club code must be between 2 and 12 characters';
    else if (!/^[A-Z0-9_-]+$/.test(code)) e.code = 'Club code can contain only letters, numbers, underscores, and hyphens';

    if (description.length > 1_000) e.description = 'Description cannot exceed 1,000 characters';
    return e;
  };

  const handleSave = async () => {
    if (anyActionPending) return;

    const validationErrors = validate();
    if (Object.keys(validationErrors).length) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    const currentClub = modal.club;
    const input: ClubInput = {
      ...form,
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      description: form.description.trim(),
    };

    setPendingAction('save');
    setActionError(null);

    try {
      if (currentClub) {
        if (usesClubsApi) {
          await clubsApi.update(currentClub.id, input);
          setReloadToken(value => value + 1);
        } else {
          const updated = { ...currentClub, ...input };
          setClubs(prev => prev.map(club => club.id === updated.id ? updated : club));
        }
        toast('Club updated successfully');
      } else {
        if (usesClubsApi) {
          await clubsApi.create(input);
          setPage(1);
          setReloadToken(value => value + 1);
        } else {
          const created = { id: `c${Date.now()}`, ...input, members: 0, created: '18 Aug 2026' };
          setClubs(prev => [created, ...prev]);
          setPage(1);
        }
        toast('Club created successfully');
      }

      setModal({ open: false, club: null });
    } catch (error) {
      const message = getApiErrorMessage(error, 'Unable to save the club.');
      const fieldErrors = mapClubFieldErrors(getApiValidationMessages(error));
      if (Object.keys(fieldErrors).length) setErrors(current => ({ ...current, ...fieldErrors }));
      setActionError(message);
      toast(message, 'error');
    } finally {
      setPendingAction(null);
    }
  };

  const handleStatusChange = async (club: Club, newStatus: ClubStatus) => {
    if (anyActionPending) return;

    const actionKey = `status:${club.id}`;
    setPendingAction(actionKey);
    setActionError(null);

    try {
      if (usesClubsApi) {
        await clubsApi.changeStatus(club.id, newStatus);
        setReloadToken(value => value + 1);
      } else {
        const updated = { ...club, status: newStatus };
        setClubs(prev => prev.map(item => item.id === updated.id ? updated : item));
      }
      toast(`Club ${newStatus === 'Active' ? 'activated' : 'deactivated'}`);
      setConfirm({ open: false, club: null, status: 'Inactive' });
    } catch (error) {
      const message = getApiErrorMessage(error, `Unable to ${newStatus === 'Active' ? 'activate' : 'deactivate'} the club.`);
      setActionError(message);
      toast(message, 'error');
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Administration' }, { label: 'Manage Clubs' }]}
        title="Manage Clubs"
        subtitle="Manage all clubs in the system"
        action={<Button variant="primary" onClick={openAdd} disabled={loading || anyActionPending}>+ Add Club</Button>}
      />
      <Card>
        <div className="p-4 border-b border-gray-100">
          <FilterBar>
            <SearchInput value={search} onChange={value => setSearch(value.slice(0, 120))} placeholder="Search by name or code..." />
            <Select
              options={[{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]}
              placeholder="All statuses"
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value as '' | ClubStatus);
                setPage(1);
              }}
            />
          </FilterBar>
          {loadError && (
            <Alert type="error">
              <div className="flex items-center gap-3">
                <span>{loadError}</span>
                <button
                  type="button"
                  className="font-medium underline disabled:opacity-50"
                  disabled={loading}
                  onClick={() => setReloadToken(value => value + 1)}
                >
                  Retry
                </button>
              </div>
            </Alert>
          )}
          {actionError && !modal.open && !confirm.open && <Alert type="error">{actionError}</Alert>}
        </div>
        {loading ? (
          <div className="px-4 py-10 text-center text-sm text-slate-500" role="status" aria-live="polite">
            Loading clubs...
          </div>
        ) : (
          <>
            <Table headers={['Club', 'Code', 'Status', 'Members', 'Created', 'Actions']}>
              {visibleClubs.length === 0 ? (
                <Tr>
                  <Td colSpan={6} className="py-10 text-center text-slate-500">No clubs found.</Td>
                </Tr>
              ) : visibleClubs.map(club => {
                const statusPending = pendingAction === `status:${club.id}`;
                const rowActionsDisabled = anyActionPending || loading;

                return (
                  <Tr key={club.id}>
                    <Td>
                      <p className="font-medium text-slate-800">{club.name}</p>
                      <p className="text-xs text-slate-500">{club.description}</p>
                    </Td>
                    <Td><span className="font-mono text-xs font-semibold text-slate-600">{club.code}</span></Td>
                    <Td><Badge status={club.status} /></Td>
                    <Td>{club.members}</Td>
                    <Td><span className="text-slate-500">{club.created}</span></Td>
                    <Td>
                      <div className="flex gap-2">
                        <button
                          disabled={rowActionsDisabled}
                          onClick={() => openEdit(club)}
                          className="text-xs text-blue-600 hover:underline font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Edit
                        </button>
                        {club.status === 'Active' ? (
                          <button
                            disabled={rowActionsDisabled}
                            onClick={() => {
                              setActionError(null);
                              setConfirm({ open: true, club, status: 'Inactive' });
                            }}
                            className="text-xs text-amber-600 hover:underline font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {statusPending ? 'Updating...' : 'Deactivate'}
                          </button>
                        ) : (
                          <button
                            disabled={rowActionsDisabled}
                            onClick={() => void handleStatusChange(club, 'Active')}
                            className="text-xs text-green-600 hover:underline font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {statusPending ? 'Updating...' : 'Activate'}
                          </button>
                        )}
                      </div>
                    </Td>
                  </Tr>
                );
              })}
            </Table>
            {pagination.total > pagination.limit && (
              <Pagination
                page={page}
                total={pagination.total}
                perPage={pagination.limit}
                onChange={setPage}
              />
            )}
          </>
        )}
      </Card>

      <Modal
        open={modal.open}
        onClose={closeModal}
        title={modal.club ? 'Edit Club' : 'Add Club'}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeModal} disabled={saving}>Cancel</Button>
            <Button variant="primary" onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {actionError && <Alert type="error">{actionError}</Alert>}
          <Input label="Club Name" value={form.name} maxLength={120} disabled={saving} onChange={e => updateFormField('name', e.target.value)} error={errors.name} placeholder="e.g. Badminton Club" />
          <Input label="Club Code" value={form.code} maxLength={12} disabled={saving} onChange={e => updateFormField('code', e.target.value.toUpperCase())} error={errors.code} placeholder="e.g. BAD" />
          <Textarea label="Description" value={form.description} maxLength={1_000} disabled={saving} onChange={e => updateFormField('description', e.target.value)} error={errors.description} placeholder="Brief description of this club" />
          <Select
            label="Status"
            value={form.status}
            disabled={saving}
            onChange={e => updateFormField('status', e.target.value as ClubStatus)}
            options={[{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]}
          />
        </div>
      </Modal>

      <Modal
        open={confirm.open}
        onClose={closeConfirmation}
        title="Deactivate Club"
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeConfirmation} disabled={anyActionPending}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={anyActionPending}
              onClick={() => confirm.club && void handleStatusChange(confirm.club, confirm.status)}
            >
              {anyActionPending ? 'Deactivating...' : 'Deactivate'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {actionError && <Alert type="error">{actionError}</Alert>}
          <p className="text-sm text-slate-700">
            Are you sure you want to deactivate "{confirm.club?.name}"? Members will lose access to club features.
          </p>
        </div>
      </Modal>
    </div>
  );
}
