import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { PageHeader, Card, Select, FilterBar } from '../../components/ui';
import { useState } from 'react';

const HISTORY_ENTRIES = [
  { type: 'Status Changed', icon: '↻', actor: 'System', time: '01 Aug 2026, 00:00', detail: 'Status changed from Published to In Progress' },
  { type: 'Task Created', icon: '✓', actor: 'Sarah Lee', time: '28 Jul 2026, 10:00', detail: 'Task "Book venue for finals" created and assigned to Anna Tran' },
  { type: 'Milestone Completed', icon: '★', actor: 'Sarah Lee', time: '28 Jul 2026, 09:30', detail: 'Milestone "Draw Ceremony" marked complete' },
  { type: 'Milestone Completed', icon: '★', actor: 'Sarah Lee', time: '25 Jul 2026, 18:00', detail: 'Milestone "Registration Closes" marked complete' },
  { type: 'Contributor Added', icon: '+', actor: 'Sarah Lee', time: '01 Jun 2026, 14:00', detail: 'Anna Tran added as contributor' },
  { type: 'Discussion Created', icon: '💬', actor: 'Anna Tran', time: '12 Aug 2026, 14:00', detail: 'Thread "Prize Sponsorship Update" created' },
  { type: 'Discussion Created', icon: '💬', actor: 'Sarah Lee', time: '10 Aug 2026, 09:00', detail: 'Thread "Venue Logistics for Finals" created' },
  { type: 'Event Created', icon: '📅', actor: 'Sarah Lee', time: '01 May 2026, 09:00', detail: 'Event created and saved as Draft' },
];

export default function EventHistory() {
  const { eventId } = useParams();
  const { state } = useApp();
  const navigate = useNavigate();
  const [typeFilter, setTypeFilter] = useState('');
  const ev = state.events.find(e => e.id === eventId);

  const filtered = HISTORY_ENTRIES.filter(h => !typeFilter || h.type === typeFilter);
  const types = [...new Set(HISTORY_ENTRIES.map(h => h.type))];

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Events', href: '/events' }, { label: ev?.name ?? '', href: `/events/${eventId}` }, { label: 'History' }]}
        title="Event History"
        subtitle="Read-only audit trail"
      />
      <div className="mb-4">
        <FilterBar>
          <Select
            options={types.map(t => ({ value: t, label: t }))}
            placeholder="All activity types"
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
          />
        </FilterBar>
      </div>
      <Card className="p-6">
        <div className="space-y-0">
          {filtered.map((h, i) => (
            <div key={i} className="flex gap-4">
              <div className="flex flex-col items-center flex-shrink-0">
                <div className="w-8 h-8 rounded-full bg-blue-100 border-2 border-blue-300 flex items-center justify-center text-sm text-blue-600 font-bold">{h.icon}</div>
                {i < filtered.length - 1 && <div className="w-px flex-1 bg-gray-200 my-1 min-h-6" />}
              </div>
              <div className="pb-6">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-xs font-semibold text-slate-600 px-2 py-0.5 bg-gray-100 rounded">{h.type}</span>
                  <span className="text-xs text-slate-400">{h.time}</span>
                </div>
                <p className="text-sm text-slate-700">{h.detail}</p>
                <p className="text-xs text-slate-400 mt-0.5">By {h.actor}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
