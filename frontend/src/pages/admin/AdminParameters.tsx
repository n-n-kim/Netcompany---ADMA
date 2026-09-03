import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SYSTEM_PARAMETERS } from '../../data/mock';
import { PageHeader, Button, SearchInput, Card, Table, Tr, Td, Modal, Input, Textarea } from '../../components/ui';

type Param = typeof SYSTEM_PARAMETERS[0];

export default function AdminParameters() {
  const { toast } = useApp();
  const [params, setParams] = useState<Param[]>(SYSTEM_PARAMETERS);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<{ open: boolean; param: Param | null }>({ open: false, param: null });
  const [form, setForm] = useState({ parameter: '', value: '', type: 'String', description: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const filtered = params.filter(p =>
    p.parameter.toLowerCase().includes(search.toLowerCase()) ||
    p.description.toLowerCase().includes(search.toLowerCase())
  );

  const openEdit = (p: Param) => {
    setForm({ parameter: p.parameter, value: p.value, type: p.type, description: p.description });
    setErrors({});
    setModal({ open: true, param: p });
  };

  const openAdd = () => {
    setForm({ parameter: '', value: '', type: 'String', description: '' });
    setErrors({});
    setModal({ open: true, param: null });
  };

  const handleSave = () => {
    const e: Record<string, string> = {};
    if (!form.parameter.trim()) e.parameter = 'Parameter name is required';
    if (!form.value.trim()) e.value = 'Value is required';
    if (Object.keys(e).length) { setErrors(e); return; }

    if (modal.param) {
      setParams(prev => prev.map(p => p.id === modal.param!.id ? { ...p, ...form, lastUpdated: '18 Aug 2026' } : p));
      toast('Parameter updated');
    } else {
      setParams(prev => [...prev, { id: `sp${Date.now()}`, ...form, lastUpdated: '18 Aug 2026' }]);
      toast('Parameter added');
    }
    setModal({ open: false, param: null });
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Administration' }, { label: 'System Parameters' }]}
        title="System Parameters"
        subtitle="Manage global configuration parameters"
        action={<Button variant="primary" onClick={openAdd}>+ Add Parameter</Button>}
      />
      <Card>
        <div className="p-4 border-b border-gray-100">
          <SearchInput value={search} onChange={setSearch} placeholder="Search parameters..." />
        </div>
        <Table headers={['Parameter', 'Value', 'Type', 'Description', 'Last Updated', 'Actions']}>
          {filtered.map(p => (
            <Tr key={p.id}>
              <Td><span className="font-mono text-xs font-semibold text-slate-700">{p.parameter}</span></Td>
              <Td><span className="font-medium">{p.value}</span></Td>
              <Td><span className="text-xs px-2 py-0.5 bg-gray-100 rounded text-slate-600">{p.type}</span></Td>
              <Td><span className="text-slate-500">{p.description}</span></Td>
              <Td><span className="text-slate-500 text-xs">{p.lastUpdated}</span></Td>
              <Td>
                <button onClick={() => openEdit(p)} className="text-xs text-blue-600 hover:underline font-medium">Edit</button>
              </Td>
            </Tr>
          ))}
        </Table>
      </Card>

      <Modal
        open={modal.open}
        onClose={() => setModal({ open: false, param: null })}
        title={modal.param ? 'Edit Parameter' : 'Add Parameter'}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModal({ open: false, param: null })}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>Save</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input label="Parameter Name" value={form.parameter} onChange={e => setForm(f => ({ ...f, parameter: e.target.value.toUpperCase() }))} error={errors.parameter} disabled={!!modal.param} />
          <Input label="Value" value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} error={errors.value} />
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600 uppercase tracking-wide">Type</label>
            <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))} className="h-10 px-3 border border-gray-300 rounded text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
              {['String', 'Integer', 'Date', 'Boolean'].map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          <Textarea label="Description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
        </div>
      </Modal>
    </div>
  );
}
