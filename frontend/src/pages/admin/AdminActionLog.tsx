import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ACTION_LOGS } from '../../data/mock';
import { PageHeader, Button, SearchInput, Card, Table, Tr, Td, FilterBar, Select } from '../../components/ui';

export default function AdminActionLog() {
  const { toast } = useApp();
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');

  const filtered = ACTION_LOGS.filter(l =>
    (l.admin.toLowerCase().includes(search.toLowerCase()) ||
      l.action.toLowerCase().includes(search.toLowerCase()) ||
      l.entity.toLowerCase().includes(search.toLowerCase())) &&
    (!actionFilter || l.action === actionFilter)
  );

  const uniqueActions = [...new Set(ACTION_LOGS.map(l => l.action))];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Administration' }, { label: 'Action Log' }]}
        title="Administrative Action Log"
        subtitle="Read-only audit trail of all administrative actions"
        action={<Button variant="secondary" onClick={() => toast('Exporting log...')}>Export Log</Button>}
      />
      <Card>
        <div className="p-4 border-b border-gray-100">
          <FilterBar>
            <SearchInput value={search} onChange={setSearch} placeholder="Search by admin, action, or entity..." />
            <Select
              options={uniqueActions.map(a => ({ value: a, label: a }))}
              placeholder="All actions"
              value={actionFilter}
              onChange={e => setActionFilter(e.target.value)}
            />
          </FilterBar>
        </div>
        <Table headers={['Date & Time', 'Administrator', 'Action', 'Entity', 'Details']}>
          {filtered.map(l => (
            <Tr key={l.id}>
              <Td><span className="text-slate-500 text-xs whitespace-nowrap">{l.dateTime}</span></Td>
              <Td><span className="font-medium">{l.admin}</span></Td>
              <Td>
                <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                  l.action.includes('Approved') ? 'bg-green-50 text-green-700' :
                  l.action.includes('Rejected') ? 'bg-red-50 text-red-700' :
                  l.action.includes('Changes') ? 'bg-orange-50 text-orange-700' :
                  'bg-gray-100 text-gray-700'
                }`}>{l.action}</span>
              </Td>
              <Td><span className="font-mono text-xs text-slate-600">{l.entity}</span></Td>
              <Td><span className="text-slate-500">{l.details}</span></Td>
            </Tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
