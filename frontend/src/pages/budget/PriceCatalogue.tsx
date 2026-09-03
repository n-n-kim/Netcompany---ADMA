import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PRICE_CATALOGUE, formatVND } from '../../data/mock';
import { PageHeader, Button, SearchInput, Select, FilterBar, Card, Table, Tr, Td, Badge, Modal, Input, KpiCard, StatsRow, Drawer } from '../../components/ui';

type CatalogueItem = typeof PRICE_CATALOGUE[0];

export default function PriceCatalogue() {
  const { toast } = useApp();
  const [items, setItems] = useState<CatalogueItem[]>(PRICE_CATALOGUE);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modal, setModal] = useState<{ open: boolean; item: CatalogueItem | null }>({ open: false, item: null });
  const [drawer, setDrawer] = useState<{ open: boolean; item: CatalogueItem | null }>({ open: false, item: null });
  const [form, setForm] = useState({ name: '', category: 'Equipment', unit: '', referencePrice: '', currency: 'VND', effectiveFrom: '', status: 'Active' });

  const categories = [...new Set(items.map(i => i.category))];

  const filtered = items.filter(i =>
    i.name.toLowerCase().includes(search.toLowerCase()) &&
    (!categoryFilter || i.category === categoryFilter) &&
    (!statusFilter || i.status === statusFilter)
  );

  const openAdd = () => {
    setForm({ name: '', category: 'Equipment', unit: '', referencePrice: '', currency: 'VND', effectiveFrom: '', status: 'Active' });
    setModal({ open: true, item: null });
  };

  const openEdit = (item: CatalogueItem) => {
    setForm({ name: item.name, category: item.category, unit: item.unit, referencePrice: String(item.referencePrice), currency: item.currency, effectiveFrom: item.effectiveFrom, status: item.status });
    setModal({ open: true, item });
  };

  const handleSave = () => {
    if (modal.item) {
      setItems(prev => prev.map(i => i.id === modal.item!.id ? { ...i, ...form, referencePrice: Number(form.referencePrice) } : i));
      toast('Catalogue item updated');
    } else {
      setItems(prev => [...prev, { id: `pc${Date.now()}`, ...form, referencePrice: Number(form.referencePrice) }]);
      toast('Catalogue item added');
    }
    setModal({ open: false, item: null });
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Budget Planning' }, { label: 'Price Catalogue' }]}
        title="Price Catalogue"
        subtitle="Reference prices for common budget items"
        action={<Button variant="primary" onClick={openAdd}>+ Add Catalogue Item</Button>}
      />
      <StatsRow>
        <KpiCard label="Active Items" value={items.filter(i => i.status === 'Active').length} />
        <KpiCard label="Categories" value={categories.length} />
        <KpiCard label="Updated This Month" value={3} />
        <KpiCard label="Total Items" value={items.length} />
      </StatsRow>
      <Card>
        <div className="p-4 border-b border-gray-100">
          <FilterBar>
            <SearchInput value={search} onChange={setSearch} placeholder="Search items..." />
            <Select
              options={categories.map(c => ({ value: c, label: c }))}
              placeholder="All categories"
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
            />
            <Select
              options={[{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]}
              placeholder="All statuses"
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            />
          </FilterBar>
        </div>
        <Table headers={['Item Name', 'Category', 'Unit', 'Reference Price', 'Currency', 'Effective From', 'Status', 'Actions']}>
          {filtered.map(item => (
            <Tr key={item.id}>
              <Td><span className="font-medium text-slate-800">{item.name}</span></Td>
              <Td>{item.category}</Td>
              <Td>{item.unit}</Td>
              <Td><span className="font-medium">{item.referencePrice.toLocaleString()}</span></Td>
              <Td>{item.currency}</Td>
              <Td><span className="text-slate-500">{item.effectiveFrom}</span></Td>
              <Td><Badge status={item.status} /></Td>
              <Td>
                <div className="flex gap-2">
                  <button onClick={() => openEdit(item)} className="text-xs text-blue-600 hover:underline">Edit</button>
                  <button onClick={() => setDrawer({ open: true, item })} className="text-xs text-slate-500 hover:underline">History</button>
                </div>
              </Td>
            </Tr>
          ))}
        </Table>
      </Card>

      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false, item: null })}
        title={modal.item ? 'Edit Catalogue Item' : 'Add Catalogue Item'}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModal({ open: false, item: null })}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>Save</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input label="Item Name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
          <Select label="Category" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} options={['Equipment', 'Operational', 'Event', 'Recurring Activity', 'Sponsorship'].map(c => ({ value: c, label: c }))} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Unit" value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))} placeholder="e.g. Box, Piece, Day" />
            <Input label="Reference Price (VND)" type="number" value={form.referencePrice} onChange={e => setForm(f => ({ ...f, referencePrice: e.target.value }))} />
          </div>
          <Input label="Effective From" type="date" value={form.effectiveFrom} onChange={e => setForm(f => ({ ...f, effectiveFrom: e.target.value }))} />
          <Select label="Status" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} options={[{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]} />
        </div>
      </Modal>

      <Drawer open={drawer.open} onClose={() => setDrawer({ open: false, item: null })} title={`Price History — ${drawer.item?.name ?? ''}`}>
        <p className="text-sm text-slate-500 mb-4">Reference price changes over time</p>
        {[
          { date: '01 Jan 2026', price: drawer.item?.referencePrice ?? 0, note: 'Current price' },
          { date: '01 Jan 2025', price: Math.round((drawer.item?.referencePrice ?? 0) * 0.9), note: 'Previous year' },
          { date: '01 Jan 2024', price: Math.round((drawer.item?.referencePrice ?? 0) * 0.8), note: 'Historical' },
        ].map((h, i) => (
          <div key={i} className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
            <div>
              <p className="text-sm font-medium text-slate-800">{h.price.toLocaleString()} VND</p>
              <p className="text-xs text-slate-500">{h.note}</p>
            </div>
            <span className="text-xs text-slate-400">{h.date}</span>
          </div>
        ))}
        <p className="text-xs text-slate-400 mt-4">* Catalogue prices are reference values and do not automatically override plan amounts.</p>
      </Drawer>
    </div>
  );
}
