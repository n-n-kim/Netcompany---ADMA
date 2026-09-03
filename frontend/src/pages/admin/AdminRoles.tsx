import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ROLES as ROLE_LIST } from '../../data/mock';
import { PageHeader, Button, Card, Alert } from '../../components/ui';

const PERMISSION_GROUPS = [
  {
    group: 'System Administration',
    permissions: ['Manage Clubs', 'Manage Users', 'Manage Roles', 'Manage Parameters', 'View Action Log'],
  },
  {
    group: 'Budget Planning',
    permissions: ['View Budget Plans', 'Create Budget Plans', 'Edit Budget Plans', 'Submit Budget Plans', 'Configure Planning Cycle', 'Manage Categories', 'View Price Catalogue'],
  },
  {
    group: 'Budget Review',
    permissions: ['Review Budget Plans', 'Approve/Reject Plans', 'Request Changes', 'Review Adjustments', 'Approve Adjustments'],
  },
  {
    group: 'Event Operations',
    permissions: ['View Events', 'Create Events', 'Edit Events', 'Manage Tasks', 'Manage Milestones', 'Add Contributors'],
  },
  {
    group: 'Expense Tracking',
    permissions: ['View Expenses', 'Record Invoices', 'Edit Own Invoices', 'Review Invoices', 'Approve/Reject Invoices', 'View Expense Overview'],
  },
  {
    group: 'Reporting',
    permissions: ['View Reports', 'Export Reports'],
  },
  {
    group: 'Audit',
    permissions: ['View Audit Trails', 'Export Audit Log'],
  },
];

const DEFAULT_PERMISSIONS: Record<string, Record<string, boolean>> = {
  system_admin: {
    'Manage Clubs': true, 'Manage Users': true, 'Manage Roles': true, 'Manage Parameters': true, 'View Action Log': true,
    'View Budget Plans': true, 'View Events': true, 'View Expenses': true, 'View Audit Trails': true, 'Export Audit Log': true,
  },
  chairman: {
    'View Budget Plans': true, 'Configure Planning Cycle': true, 'Manage Categories': true, 'View Price Catalogue': true,
    'Review Budget Plans': true, 'Approve/Reject Plans': true, 'Request Changes': true, 'Review Adjustments': true, 'Approve Adjustments': true,
    'View Events': true, 'View Expenses': true, 'View Expense Overview': true,
    'View Reports': true, 'Export Reports': true, 'View Audit Trails': true,
  },
  financial_controller: {
    'View Budget Plans': true, 'View Events': true,
    'View Expenses': true, 'Review Invoices': true, 'Approve/Reject Invoices': true, 'View Expense Overview': true,
    'View Reports': true, 'Export Reports': true,
  },
  club_owner: {
    'View Budget Plans': true, 'Create Budget Plans': true, 'Edit Budget Plans': true, 'Submit Budget Plans': true,
    'View Events': true, 'Create Events': true, 'Edit Events': true, 'Manage Tasks': true, 'Manage Milestones': true, 'Add Contributors': true,
    'View Expenses': true, 'Record Invoices': true, 'Edit Own Invoices': true,
    'View Reports': true,
  },
  contributor: {
    'View Budget Plans': true, 'Edit Budget Plans': true,
    'View Events': true, 'Manage Tasks': true,
    'View Expenses': true, 'Record Invoices': true,
    'View Reports': true,
  },
};

export default function AdminRoles() {
  const { toast } = useApp();
  const [selectedRole, setSelectedRole] = useState('system_admin');
  const [permissions, setPermissions] = useState(DEFAULT_PERMISSIONS);
  const [dirty, setDirty] = useState(false);

  const toggle = (perm: string) => {
    setPermissions(prev => ({
      ...prev,
      [selectedRole]: { ...prev[selectedRole], [perm]: !prev[selectedRole]?.[perm] },
    }));
    setDirty(true);
  };

  const handleSave = () => {
    setDirty(false);
    toast('Permissions saved');
  };

  return (
    <div>
      <PageHeader
        breadcrumbs={[{ label: 'Administration' }, { label: 'Roles & Permissions' }]}
        title="Roles & Permissions"
        subtitle="Configure what each role can do in the system"
        action={
          <div className="flex items-center gap-2">
            {dirty && <span className="text-xs text-amber-600 font-medium">Unsaved changes</span>}
            <Button variant="primary" onClick={handleSave} disabled={!dirty}>Save Changes</Button>
          </div>
        }
      />
      {dirty && <div className="mb-4"><Alert type="warning">You have unsaved changes. Click "Save Changes" to apply.</Alert></div>}
      <div className="flex gap-5">
        {/* Role list */}
        <Card className="w-52 flex-shrink-0 p-2">
          {ROLE_LIST.map(role => (
            <button
              key={role.value}
              onClick={() => setSelectedRole(role.value)}
              className={`w-full text-left px-3 py-2.5 rounded text-sm transition-colors ${selectedRole === role.value ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-600 hover:bg-gray-50'}`}
            >
              {role.label}
            </button>
          ))}
        </Card>

        {/* Permissions */}
        <div className="flex-1 space-y-4">
          {PERMISSION_GROUPS.map(group => (
            <Card key={group.group} className="overflow-hidden">
              <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{group.group}</p>
              </div>
              <div className="p-4 grid grid-cols-2 gap-2">
                {group.permissions.map(perm => (
                  <label key={perm} className="flex items-center gap-2.5 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={!!permissions[selectedRole]?.[perm]}
                      onChange={() => toggle(perm)}
                      className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-slate-700 group-hover:text-slate-900">{perm}</span>
                  </label>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
