import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { CLUBS } from '../../data/mock';
import { PageHeader, Button, SearchInput, Select, FilterBar, Card, Table, Tr, Td, Badge, KpiCard, StatsRow, Tabs } from '../../components/ui';

const TABS = ['Upcoming', 'In Progress', 'Past', 'All'];

export default function Events() {
  const { state } = useApp();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('All');
  const [clubFilter, setClubFilter] = useState('');
  const canCreate = state.role === 'club_owner' || state.role === 'contributor';

  const visibleClub = state.role === 'club_owner' || state.role === 'contributor' ? 'Badminton Club' : '';

  const events = state.events.filter(e => {
    const matchSearch = e.name.toLowerCase().includes(search.toLowerCase());
    const matchTab = activeTab === 'All' ||
      (activeTab === 'In Progress' && e.status === 'In Progress') ||
      (activeTab === 'Upcoming' && e.status === 'Published') ||
      (activeTab === 'Past' && (e.status === 'Completed' || e.status === 'Cancelled'));
    const matchClub = !clubFilter || e.club === clubFilter;
    const matchRole = !visibleClub || e.club === visibleClub;
    return matchSearch && matchTab && matchClub && matchRole;
  });

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Event Operation' }, { label: 'Events' }]}
        title="Events"
        subtitle="Manage club events and operations"
        action={canCreate ? <Button variant="primary" onClick={() => navigate('/events/new')}>+ Create Event</Button> : undefined}
      />
      <StatsRow>
        <KpiCard label="Total Events" value={state.events.length} />
        <KpiCard label="In Progress" value={state.events.filter(e => e.status === 'In Progress').length} highlight="success" />
        <KpiCard label="Upcoming" value={state.events.filter(e => e.status === 'Published').length} />
        <KpiCard label="Needs Attention" value={state.events.filter(e => e.tasks.some(t => t.status === 'Open' && t.priority === 'High')).length} highlight="warning" />
      </StatsRow>

      <Card className="overflow-hidden">
        <div className="border-b border-gray-200 px-4 pt-2">
          <Tabs tabs={TABS} active={activeTab} onChange={setActiveTab} />
        </div>
        <div className="p-4 border-b border-gray-100">
          <FilterBar>
            <SearchInput value={search} onChange={setSearch} placeholder="Search events..." />
            {!visibleClub && (
              <Select
                options={CLUBS.map(c => ({ value: c.name, label: c.name }))}
                placeholder="All clubs"
                value={clubFilter}
                onChange={e => setClubFilter(e.target.value)}
              />
            )}
          </FilterBar>
        </div>
        <Table headers={['Event Name', 'Club', 'Type', 'Schedule', 'Status', 'Contributors', 'Tasks', 'Action']}>
          {events.map(ev => (
            <Tr key={ev.id} onClick={() => navigate(`/events/${ev.id}`)}>
              <Td><span className="font-medium text-blue-700 hover:underline">{ev.name}</span></Td>
              <Td>{ev.club}</Td>
              <Td><span className="text-xs px-2 py-0.5 bg-gray-100 rounded text-slate-600">{ev.type}</span></Td>
              <Td><span className="text-xs text-slate-500">{ev.startDate} – {ev.endDate}</span></Td>
              <Td><Badge status={ev.status} /></Td>
              <Td>{ev.contributors.length}</Td>
              <Td>
                <span className={`text-xs font-medium ${ev.tasks.some(t => t.status === 'Open') ? 'text-amber-600' : 'text-slate-500'}`}>
                  {ev.tasks.filter(t => t.status === 'Completed').length}/{ev.tasks.length} done
                </span>
              </Td>
              <Td>
                <button onClick={e => { e.stopPropagation(); navigate(`/events/${ev.id}`); }} className="text-xs text-blue-600 hover:underline font-medium">View</button>
              </Td>
            </Tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
