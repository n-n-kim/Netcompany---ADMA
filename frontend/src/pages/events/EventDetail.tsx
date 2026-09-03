import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { type Milestone, type Task } from '../../data/mock';
import { PageHeader, Button, Card, Badge, Tabs, Table, Tr, Td, KpiCard, StatsRow, Modal, Input, Select, Avatar } from '../../components/ui';

let seq = 1;
const uid = () => `new_${Date.now()}_${seq++}`;

export default function EventDetail() {
  const { eventId } = useParams();
  const { state, toast } = useApp();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('Overview');
  const [taskModal, setTaskModal] = useState(false);
  const [contribModal, setContribModal] = useState(false);
  const [milestoneModal, setMilestoneModal] = useState(false);
  const [events, setEvents] = useState(state.events);
  const [taskForm, setTaskForm] = useState({ title: '', assignee: '', dueDate: '', priority: 'Medium' });
  const [milestoneForm, setMilestoneForm] = useState({ name: '', dueDate: '' });

  const ev = events.find(e => e.id === eventId);
  if (!ev) return <div className="p-8 text-slate-500">Event not found.</div>;

  const canEdit = state.role === 'club_owner' || state.role === 'contributor';

  const addTask = () => {
    const task: Task = { id: uid(), ...taskForm, priority: taskForm.priority as Task['priority'], assigner: 'Sarah Lee', status: 'Open' };
    setEvents(prev => prev.map(e => e.id === eventId ? { ...e, tasks: [...e.tasks, task] } : e));
    toast('Task added');
    setTaskModal(false);
    setTaskForm({ title: '', assignee: '', dueDate: '', priority: 'Medium' });
  };

  const addMilestone = () => {
    const m: Milestone = { id: uid(), name: milestoneForm.name, dueDate: milestoneForm.dueDate, status: 'Pending' };
    setEvents(prev => prev.map(e => e.id === eventId ? { ...e, milestones: [...e.milestones, m] } : e));
    toast('Milestone added');
    setMilestoneModal(false);
  };

  const completeMilestone = (id: string) => {
    setEvents(prev => prev.map(e => e.id === eventId ? { ...e, milestones: e.milestones.map(m => m.id === id ? { ...m, status: 'Completed' as const, completedAt: '18 Aug 2026' } : m) } : e));
    toast('Milestone completed');
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Events', href: '/events' }, { label: ev.name }]}
        title={ev.name}
        subtitle={`${ev.club} · ${ev.startDate} – ${ev.endDate}`}
        action={canEdit ? <Button variant="secondary" onClick={() => navigate(`/events/${eventId}/edit`)}>Edit Event</Button> : undefined}
      />

      {/* Status bar */}
      <Card className="p-5 mb-5">
        <div className="grid grid-cols-5 gap-4 text-sm">
          <div><p className="text-xs text-slate-500 uppercase mb-1">Status</p><Badge status={ev.status} /></div>
          <div><p className="text-xs text-slate-500 uppercase mb-1">Club</p><p className="font-medium">{ev.club}</p></div>
          <div><p className="text-xs text-slate-500 uppercase mb-1">Type</p><p className="font-medium">{ev.type}</p></div>
          <div><p className="text-xs text-slate-500 uppercase mb-1">Owner</p><p className="font-medium">{ev.owner}</p></div>
          <div><p className="text-xs text-slate-500 uppercase mb-1">Linked Plan</p><p className="text-xs">{ev.linkedPlan}</p></div>
        </div>
      </Card>

      <StatsRow>
        <KpiCard label="Milestones" value={`${ev.milestones.filter(m => m.status === 'Completed').length}/${ev.milestones.length} done`} />
        <KpiCard label="Open Tasks" value={ev.tasks.filter(t => t.status === 'Open' || t.status === 'In Progress').length} highlight={ev.tasks.some(t => t.status === 'Open' && t.priority === 'High') ? 'warning' : undefined} />
        <KpiCard label="Contributors" value={ev.contributors.length} />
        <KpiCard label="Threads" value={ev.threads.length} />
      </StatsRow>

      <Card className="overflow-hidden">
        <div className="border-b border-gray-200 px-4 pt-2">
          <Tabs tabs={['Overview', 'Milestones', 'Tasks', 'Contributors', 'Communication', 'History']} active={activeTab} onChange={setActiveTab} />
        </div>
        <div className="p-5">

          {activeTab === 'Overview' && (
            <div className="space-y-5">
              <div>
                <p className="text-sm font-semibold text-slate-700 mb-2">Description</p>
                <p className="text-sm text-slate-600">{ev.description}</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-700 mb-2">Key Milestones</p>
                <div className="space-y-2">
                  {ev.milestones.slice(0, 3).map(m => (
                    <div key={m.id} className="flex items-center justify-between p-2.5 border border-gray-100 rounded">
                      <span className="text-sm text-slate-700">{m.name}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-slate-500">{m.dueDate}</span>
                        <Badge status={m.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-700 mb-2">Recent Tasks</p>
                <div className="space-y-2">
                  {ev.tasks.slice(0, 3).map(t => (
                    <div key={t.id} className="flex items-center justify-between p-2.5 border border-gray-100 rounded">
                      <span className="text-sm text-slate-700">{t.title}</span>
                      <div className="flex items-center gap-2">
                        <Badge status={t.priority === 'High' ? 'Warning' : 'Planned'} />
                        <Badge status={t.status === 'Completed' ? 'Completed' : t.status === 'In Progress' ? 'In Progress' : 'Open'} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Milestones' && (
            <div>
              {canEdit && <div className="mb-4"><Button variant="primary" size="sm" onClick={() => setMilestoneModal(true)}>+ Add Milestone</Button></div>}
              <Table headers={['Milestone', 'Due Date', 'Status', 'Completed At', 'Action']}>
                {ev.milestones.map(m => (
                  <Tr key={m.id}>
                    <Td><span className="font-medium">{m.name}</span></Td>
                    <Td>{m.dueDate}</Td>
                    <Td><Badge status={m.status} /></Td>
                    <Td><span className="text-slate-500">{m.completedAt ?? '—'}</span></Td>
                    <Td>
                      {m.status === 'Pending' && canEdit && (
                        <button onClick={() => completeMilestone(m.id)} className="text-xs text-green-600 hover:underline font-medium">Mark Complete</button>
                      )}
                    </Td>
                  </Tr>
                ))}
              </Table>
            </div>
          )}

          {activeTab === 'Tasks' && (
            <div>
              {canEdit && <div className="mb-4"><Button variant="primary" size="sm" onClick={() => setTaskModal(true)}>+ Add Task</Button></div>}
              <Table headers={['Title', 'Assigner', 'Assignee', 'Due Date', 'Priority', 'Status']}>
                {ev.tasks.map(t => (
                  <Tr key={t.id}>
                    <Td><span className="font-medium">{t.title}</span></Td>
                    <Td>{t.assigner}</Td>
                    <Td>{t.assignee}</Td>
                    <Td>{t.dueDate}</Td>
                    <Td><Badge status={t.priority === 'High' ? 'Warning' : t.priority === 'Low' ? 'Draft' : 'Planned'} /></Td>
                    <Td><Badge status={t.status === 'Completed' ? 'Completed' : t.status === 'In Progress' ? 'In Progress' : 'Open'} /></Td>
                  </Tr>
                ))}
              </Table>
            </div>
          )}

          {activeTab === 'Contributors' && (
            <div>
              {canEdit && <div className="mb-4"><Button variant="primary" size="sm" onClick={() => setContribModal(true)}>+ Add Contributor</Button></div>}
              <Table headers={['User', 'Role', 'Added By', 'Added Date', 'Action']}>
                {ev.contributors.map((c, i) => (
                  <Tr key={i}>
                    <Td><div className="flex items-center gap-2"><Avatar name={c} /><span className="font-medium">{c}</span></div></Td>
                    <Td>Club Member</Td>
                    <Td>{ev.owner}</Td>
                    <Td>{ev.startDate}</Td>
                    <Td>
                      {canEdit && <button className="text-xs text-red-500 hover:underline">Remove</button>}
                    </Td>
                  </Tr>
                ))}
              </Table>
            </div>
          )}

          {activeTab === 'Communication' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm font-semibold text-slate-800">Discussion Threads</p>
                <Button size="sm" variant="primary" onClick={() => navigate(`/events/${eventId}/threads/th1`)}>+ New Thread</Button>
              </div>
              <div className="space-y-3">
                {ev.threads.map(th => (
                  <button key={th.id} onClick={() => navigate(`/events/${eventId}/threads/${th.id}`)} className="w-full text-left p-4 border border-gray-200 rounded hover:border-blue-300 hover:bg-blue-50 transition-colors">
                    <p className="text-sm font-semibold text-slate-800">{th.title}</p>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-xs text-slate-500">by {th.createdBy}</span>
                      <span className="text-xs text-slate-400">{th.createdAt}</span>
                      <span className="text-xs text-slate-500">{th.comments.length} comments</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'History' && (
            <div>
              <Button size="sm" variant="secondary" onClick={() => navigate(`/events/${eventId}/history`)} className="mb-4">View Full History</Button>
              <div className="space-y-1">
                {[
                  { text: 'Status changed to In Progress', user: 'System', time: '01 Aug 2026' },
                  { text: 'Draw Ceremony milestone completed', user: 'Sarah Lee', time: '28 Jul 2026' },
                  { text: 'Registration Closed milestone completed', user: 'Sarah Lee', time: '25 Jul 2026' },
                  { text: 'Event published', user: 'Sarah Lee', time: '01 Jun 2026' },
                ].map((h, i, arr) => (
                  <div key={i} className="flex gap-3 items-start pb-3">
                    <div className="w-2 h-2 rounded-full bg-blue-400 mt-1.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm text-slate-700">{h.text}</p>
                      <p className="text-xs text-slate-400">{h.user} · {h.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Task Modal */}
      <Modal open={taskModal} onClose={() => setTaskModal(false)} title="Add Task" size="sm"
        footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setTaskModal(false)}>Cancel</Button><Button variant="primary" onClick={addTask}>Add Task</Button></div>}
      >
        <div className="space-y-3">
          <Input label="Task Title" value={taskForm.title} onChange={e => setTaskForm(f => ({ ...f, title: e.target.value }))} />
          <Input label="Assignee" value={taskForm.assignee} onChange={e => setTaskForm(f => ({ ...f, assignee: e.target.value }))} />
          <Input label="Due Date" type="date" value={taskForm.dueDate} onChange={e => setTaskForm(f => ({ ...f, dueDate: e.target.value }))} />
          <Select label="Priority" value={taskForm.priority} onChange={e => setTaskForm(f => ({ ...f, priority: e.target.value }))} options={['High', 'Medium', 'Low'].map(p => ({ value: p, label: p }))} />
        </div>
      </Modal>

      {/* Milestone Modal */}
      <Modal open={milestoneModal} onClose={() => setMilestoneModal(false)} title="Add Milestone" size="sm"
        footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setMilestoneModal(false)}>Cancel</Button><Button variant="primary" onClick={addMilestone}>Add</Button></div>}
      >
        <div className="space-y-3">
          <Input label="Milestone Name" value={milestoneForm.name} onChange={e => setMilestoneForm(f => ({ ...f, name: e.target.value }))} />
          <Input label="Due Date" type="date" value={milestoneForm.dueDate} onChange={e => setMilestoneForm(f => ({ ...f, dueDate: e.target.value }))} />
        </div>
      </Modal>

      {/* Contributor Modal */}
      <Modal open={contribModal} onClose={() => setContribModal(false)} title="Add Contributor" size="sm"
        footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setContribModal(false)}>Cancel</Button><Button variant="primary" onClick={() => { toast('Contributor added'); setContribModal(false); }}>Add</Button></div>}
      >
        <div className="space-y-3">
          <Select label="User" value="" onChange={() => {}} options={[{ value: 'Anna Tran', label: 'Anna Tran' }, { value: 'John Pham', label: 'John Pham' }]} placeholder="Select user" />
        </div>
      </Modal>
    </div>
  );
}
