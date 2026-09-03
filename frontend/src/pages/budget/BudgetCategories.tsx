import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { BUDGET_CATEGORIES } from '../../data/mock';
import { PageHeader, Button, SearchInput, Select, FilterBar, Card, Table, Tr, Td, Badge, Modal, Input, Textarea, ConfirmDialog, Alert } from '../../components/ui';

type Category = typeof BUDGET_CATEGORIES[0];

export default function BudgetCategories() {
  const { toast } = useApp();
  const [categories, setCategories] = useState<Category[]>(BUDGET_CATEGORIES);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState<{ open: boolean; cat: Category | null }>({ open: false, cat: null });
  const [confirm, setConfirm] = useState<{ open: boolean; cat: Category | null }>({ open: false, cat: null });
  const [form, setForm] = useState({ name: '', description: '', status: 'Active' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = categories.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) &&
    (!statusFilter || c.status === statusFilter)
  );

  const openAdd = () => {
    setForm({ name: '', description: '', status: 'Active' });
    setErrors({});
    setModal({ open: true, cat: null });
  };

  const openEdit = (cat: Category) => {
    setForm({ name: cat.name, description: cat.description, status: cat.status });
    setErrors({});
    setModal({ open: true, cat });
  };

  const handleSave = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = 'Category name is required';
    if (Object.keys(e).length) { setErrors(e); return; }

    if (modal.cat) {
      setCategories(prev => prev.map(c => c.id === modal.cat!.id ? { ...c, ...form } : c));
      toast('Category updated');
    } else {
      setCategories(prev => [...prev, { id: `bc${Date.now()}`, ...form, usedBy: 0 }]);
      toast('Category created');
    }
    setModal({ open: false, cat: null });
  };

  const tryDeactivate = (cat: Category) => {
    if (cat.usedBy > 0) {
      setConfirm({ open: true, cat });
    } else {
      setCategories(prev => prev.map(c => c.id === cat.id ? { ...c, status: 'Inactive' } : c));
      toast('Category deactivated');
    }
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Budget Planning' }, { label: 'Budget Categories' }]}
        title="Budget Categories"
        subtitle="Manage budget categories used in plan line items"
        action={<Button variant="primary" onClick={openAdd}>+ Add Category</Button>}
      />
      <Card>
        <div className="p-4 border-b border-gray-100">
          <FilterBar>
            <SearchInput value={search} onChange={setSearch} placeholder="Search categories..." />
            <Select
              options={[{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]}
              placeholder="All statuses"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            />
          </FilterBar>
        </div>
        <Table headers={['#', 'Category Name', 'Description', 'Status', 'Used By', 'Actions']}>
          {filtered.map((cat, i) => (
            <Tr key={cat.id}>
              <Td><span className="text-slate-400 text-xs">{i + 1}</span></Td>
              <Td><span className="font-medium text-slate-800">{cat.name}</span></Td>
              <Td><span className="text-slate-500">{cat.description}</span></Td>
              <Td><Badge status={cat.status} /></Td>
              <Td><span className="text-slate-600">{cat.usedBy} plan items</span></Td>
              <Td>
                <div className="flex gap-2">
                  <button onClick={() => openEdit(cat)} className="text-xs text-blue-600 hover:underline font-medium">Edit</button>
                  {cat.status === 'Active' ? (
                    <button onClick={() => tryDeactivate(cat)} className="text-xs text-amber-600 hover:underline font-medium">Deactivate</button>
                  ) : (
                    <button onClick={() => { setCategories(prev => prev.map(c => c.id === cat.id ? { ...c, status: 'Active' } : c)); toast('Category activated'); }} className="text-xs text-green-600 hover:underline font-medium">Activate</button>
                  )}
                </div>
              </Td>
            </Tr>
          ))}
        </Table>
      </Card>

      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false, cat: null })}
        title={modal.cat ? 'Edit Category' : 'Add Category'}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModal({ open: false, cat: null })}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>Save</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input label="Category Name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} error={errors.name} />
          <Textarea label="Description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          <Select
            label="Status"
            value={form.status}
            onChange={e => setForm(f => ({ ...f, status: e.target.value }))}
            options={[{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]}
          />
        </div>
      </Modal>

      {confirm.cat && (
        <Modal
          open={confirm.open}
          onClose={() => setConfirm({ open: false, cat: null })}
          title="Cannot Delete — Category In Use"
          size="sm"
          footer={<div className="flex justify-end"><Button variant="primary" onClick={() => setConfirm({ open: false, cat: null })}>OK</Button></div>}
        >
          <Alert type="warning">
            <p className="text-sm font-medium">This category cannot be deleted</p>
            <p className="text-xs mt-1">"{confirm.cat.name}" is used by {confirm.cat.usedBy} active budget plan items. You can deactivate it to hide it from new plans, but existing references will remain.</p>
          </Alert>
          <div className="mt-4 flex justify-end">
            <Button variant="secondary" size="sm" onClick={() => {
              setCategories(prev => prev.map(c => c.id === confirm.cat!.id ? { ...c, status: 'Inactive' } : c));
              toast('Category deactivated');
              setConfirm({ open: false, cat: null });
            }}>Deactivate Instead</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
