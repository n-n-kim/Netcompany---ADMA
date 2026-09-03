export type Role = 'system_admin' | 'chairman' | 'financial_controller' | 'club_owner' | 'contributor';

export const ROLES: { value: Role; label: string }[] = [
  { value: 'chairman', label: 'Chairman' },
  { value: 'financial_controller', label: 'Financial Controller' },
  { value: 'club_owner', label: 'Club Owner' },
  { value: 'contributor', label: 'Contributor' },
  { value: 'system_admin', label: 'System Administrator' },
];

export const USERS = [
  { id: 'u1', name: 'Michael Chen', email: 'michael.chen@adma.org', role: 'chairman' as Role, club: null, status: 'Active', lastLogin: '18 Aug 2026, 08:45' },
  { id: 'u2', name: 'David Wong', email: 'david.wong@adma.org', role: 'financial_controller' as Role, club: null, status: 'Active', lastLogin: '18 Aug 2026, 09:10' },
  { id: 'u3', name: 'Sarah Lee', email: 'sarah.lee@adma.org', role: 'club_owner' as Role, club: 'Badminton Club', status: 'Active', lastLogin: '18 Aug 2026, 09:20' },
  { id: 'u4', name: 'Anna Tran', email: 'anna.tran@adma.org', role: 'contributor' as Role, club: 'Badminton Club', status: 'Active', lastLogin: '17 Aug 2026, 16:30' },
  { id: 'u5', name: 'John Pham', email: 'john.pham@adma.org', role: 'club_owner' as Role, club: 'Photography Club', status: 'Active', lastLogin: '16 Aug 2026, 11:00' },
  { id: 'u6', name: 'System Admin', email: 'admin@adma.org', role: 'system_admin' as Role, club: null, status: 'Active', lastLogin: '18 Aug 2026, 07:00' },
  { id: 'u7', name: 'Minh Nguyen', email: 'minh.nguyen@adma.org', role: 'club_owner' as Role, club: 'Football Club', status: 'Active', lastLogin: '15 Aug 2026, 14:20' },
  { id: 'u8', name: 'Linh Vo', email: 'linh.vo@adma.org', role: 'contributor' as Role, club: 'Photography Club', status: 'Inactive', lastLogin: '10 Aug 2026, 09:00' },
];

export const CURRENT_USER_BY_ROLE: Record<Role, typeof USERS[0]> = {
  chairman: USERS[0],
  financial_controller: USERS[1],
  club_owner: USERS[2],
  contributor: USERS[3],
  system_admin: USERS[5],
};

export const CLUBS = [
  { id: 'c1', name: 'Badminton Club', code: 'BAD', status: 'Active', members: 24, created: '01 Jan 2024', description: 'Competitive and recreational badminton activities' },
  { id: 'c2', name: 'Football Club', code: 'FBL', status: 'Active', members: 32, created: '01 Jan 2024', description: 'Weekly football matches and tournaments' },
  { id: 'c3', name: 'Music Club', code: 'MUS', status: 'Active', members: 18, created: '15 Feb 2024', description: 'Musical performances and workshops' },
  { id: 'c4', name: 'Photography Club', code: 'PHO', status: 'Active', members: 15, created: '01 Mar 2024', description: 'Photography workshops and exhibitions' },
  { id: 'c5', name: 'Gaming Club', code: 'GAM', status: 'Active', members: 20, created: '01 Apr 2024', description: 'Competitive and casual gaming events' },
  { id: 'c6', name: 'Art Club', code: 'ART', status: 'Active', members: 16, created: '01 May 2024', description: 'Visual arts workshops and exhibitions' },
  { id: 'c7', name: 'Robotics Club', code: 'ROB', status: 'Active', members: 14, created: '01 Jun 2024', description: 'Robotics building and programming competitions' },
  { id: 'c8', name: 'Science Club', code: 'SCI', status: 'Active', members: 22, created: '01 Jul 2024', description: 'Science experiments and STEM outreach' },
];

export const BUDGET_CATEGORIES = [
  { id: 'bc1', name: 'Recurring Activity', description: 'Regular recurring club activities', status: 'Active', usedBy: 5 },
  { id: 'bc2', name: 'Event', description: 'One-time or annual events', status: 'Active', usedBy: 8 },
  { id: 'bc3', name: 'Equipment', description: 'Equipment and gear purchases', status: 'Active', usedBy: 12 },
  { id: 'bc4', name: 'Operational', description: 'Day-to-day operational expenses', status: 'Active', usedBy: 7 },
  { id: 'bc5', name: 'Sponsorship', description: 'Sponsorship-related expenses', status: 'Inactive', usedBy: 2 },
];

export const PRICE_CATALOGUE = [
  { id: 'pc1', name: 'Shuttlecock (box)', category: 'Equipment', unit: 'Box', referencePrice: 100000, currency: 'VND', effectiveFrom: '01 Jan 2026', status: 'Active' },
  { id: 'pc2', name: 'Badminton Racket', category: 'Equipment', unit: 'Piece', referencePrice: 1000000, currency: 'VND', effectiveFrom: '01 Jan 2026', status: 'Active' },
  { id: 'pc3', name: 'Football', category: 'Equipment', unit: 'Piece', referencePrice: 500000, currency: 'VND', effectiveFrom: '01 Jan 2026', status: 'Active' },
  { id: 'pc4', name: 'Venue Rental (hour)', category: 'Operational', unit: 'Hour', referencePrice: 800000, currency: 'VND', effectiveFrom: '01 Jan 2026', status: 'Active' },
  { id: 'pc5', name: 'Photography Equipment Rental', category: 'Equipment', unit: 'Day', referencePrice: 2000000, currency: 'VND', effectiveFrom: '01 Jan 2026', status: 'Active' },
  { id: 'pc6', name: 'Sound System Rental', category: 'Event', unit: 'Day', referencePrice: 3000000, currency: 'VND', effectiveFrom: '15 Mar 2026', status: 'Active' },
];

export const PLANNING_CYCLE = {
  id: 'fy2026',
  name: 'FY 2026',
  openDate: '01 Oct 2025',
  closeDate: '31 Oct 2025',
  status: 'Closed' as const,
};

export interface BudgetPlan {
  id: string;
  title: string;
  club: string;
  cycle: string;
  type: 'Annual' | 'Ad Hoc';
  status: 'Draft' | 'Submitted' | 'Changes Requested' | 'Approved' | 'Rejected';
  submittedAt: string | null;
  submittedBy: string | null;
  createdBy: string;
  total: number;
  approvedAmount: number;
  events: number;
  sections: PlanSection[];
}

export interface PlanSection {
  id: string;
  type: 'event' | 'club_usage';
  name: string;
  description: string;
  items: BudgetItem[];
}

export interface BudgetItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  approvedQty: number;
  approvedUnitPrice: number;
  approvedAmount: number;
  participants?: number;
  activeMonths: string[];
  notes?: string;
}

export const BUDGET_PLANS: BudgetPlan[] = [
  {
    id: 'bp1',
    title: 'Badminton Club FY 2026 Annual Plan',
    club: 'Badminton Club',
    cycle: 'FY 2026',
    type: 'Annual',
    status: 'Approved',
    submittedAt: '28 Oct 2025, 14:30',
    submittedBy: 'Sarah Lee',
    createdBy: 'Sarah Lee',
    total: 11000000,
    approvedAmount: 11000000,
    events: 2,
    sections: [
      {
        id: 'ps1',
        type: 'event',
        name: 'Annual Badminton Tournament 2026',
        description: 'The flagship annual tournament for all skill levels',
        items: [
          { id: 'bi1', name: 'Shuttlecocks', category: 'Equipment', unit: 'Tube', approvedQty: 100, approvedUnitPrice: 10000, approvedAmount: 1000000, participants: 40, activeMonths: ['Aug'], notes: 'Tournament-grade shuttlecocks' },
          { id: 'bi2', name: 'Badminton Rackets', category: 'Equipment', unit: 'Piece', approvedQty: 10, approvedUnitPrice: 1000000, approvedAmount: 10000000, participants: 40, activeMonths: ['Aug'], notes: 'For club stock and loaner use' },
        ],
      },
      {
        id: 'ps2',
        type: 'club_usage',
        name: 'Regular Club Activities',
        description: 'Monthly recurring costs for club operations',
        items: [],
      },
    ],
  },
  {
    id: 'bp2',
    title: 'Football Club FY 2026 Annual Plan',
    club: 'Football Club',
    cycle: 'FY 2026',
    type: 'Annual',
    status: 'Approved',
    submittedAt: '27 Oct 2025, 10:00',
    submittedBy: 'Minh Nguyen',
    createdBy: 'Minh Nguyen',
    total: 36000000,
    approvedAmount: 36000000,
    events: 3,
    sections: [
      {
        id: 'ps3',
        type: 'event',
        name: 'League Season Equipment',
        description: 'Equipment for the FY 2026 league season',
        items: [
          { id: 'bi3', name: 'Football Kits', category: 'Equipment', unit: 'Set', approvedQty: 20, approvedUnitPrice: 500000, approvedAmount: 10000000, participants: 32, activeMonths: ['Sep', 'Oct', 'Nov'], notes: '' },
          { id: 'bi4', name: 'Venue Rental', category: 'Operational', unit: 'Hour', approvedQty: 100, approvedUnitPrice: 800000, approvedAmount: 80000000, activeMonths: ['Sep', 'Oct', 'Nov'], notes: 'Adjusted via ADJ-2026-002' },
        ],
      },
    ],
  },
  {
    id: 'bp3',
    title: 'Music Club FY 2026 Annual Plan',
    club: 'Music Club',
    cycle: 'FY 2026',
    type: 'Annual',
    status: 'Approved',
    submittedAt: '29 Oct 2025, 16:45',
    submittedBy: 'Tuan Hoang',
    createdBy: 'Tuan Hoang',
    total: 18000000,
    approvedAmount: 18000000,
    events: 2,
    sections: [
      {
        id: 'ps4',
        type: 'event',
        name: 'Annual Concert',
        description: 'Year-end music concert',
        items: [
          { id: 'bi5', name: 'Sound System Rental', category: 'Event', unit: 'Day', approvedQty: 2, approvedUnitPrice: 3000000, approvedAmount: 6000000, activeMonths: ['Dec'], notes: '' },
        ],
      },
    ],
  },
  {
    id: 'bp4',
    title: 'Photography Club FY 2026 Annual Plan',
    club: 'Photography Club',
    cycle: 'FY 2026',
    type: 'Annual',
    status: 'Approved',
    submittedAt: '28 Oct 2025, 09:15',
    submittedBy: 'John Pham',
    createdBy: 'John Pham',
    total: 24000000,
    approvedAmount: 24000000,
    events: 4,
    sections: [],
  },
  {
    id: 'bp5',
    title: 'Gaming Club FY 2026 Ad Hoc Request',
    club: 'Gaming Club',
    cycle: 'FY 2026',
    type: 'Ad Hoc',
    status: 'Submitted',
    submittedAt: '15 Aug 2026, 11:20',
    submittedBy: 'Kevin Do',
    createdBy: 'Kevin Do',
    total: 5000000,
    approvedAmount: 0,
    events: 1,
    sections: [],
  },
  {
    id: 'bp6',
    title: 'Badminton Club Training Equipment',
    club: 'Badminton Club',
    cycle: 'FY 2026',
    type: 'Ad Hoc',
    status: 'Changes Requested',
    submittedAt: '10 Aug 2026, 08:00',
    submittedBy: 'Sarah Lee',
    createdBy: 'Sarah Lee',
    total: 3500000,
    approvedAmount: 0,
    events: 0,
    sections: [],
  },
  {
    id: 'bp7',
    title: 'Art Club FY 2026 Annual Plan',
    club: 'Art Club',
    cycle: 'FY 2026',
    type: 'Annual',
    status: 'Approved',
    submittedAt: '28 Oct 2025, 12:00',
    submittedBy: 'Hana Park',
    createdBy: 'Hana Park',
    total: 8000000,
    approvedAmount: 8000000,
    events: 2,
    sections: [
      {
        id: 'ps5',
        type: 'event',
        name: 'Annual Art Exhibition',
        description: 'Year-end art showcase',
        items: [
          { id: 'bi6', name: 'Art Supplies', category: 'Equipment', unit: 'Set', approvedQty: 20, approvedUnitPrice: 200000, approvedAmount: 4000000, activeMonths: ['Nov'], notes: '' },
          { id: 'bi7', name: 'Exhibition Space Rental', category: 'Operational', unit: 'Day', approvedQty: 2, approvedUnitPrice: 2000000, approvedAmount: 4000000, activeMonths: ['Nov'], notes: '' },
        ],
      },
    ],
  },
  {
    id: 'bp8',
    title: 'Robotics Club FY 2026 Annual Plan',
    club: 'Robotics Club',
    cycle: 'FY 2026',
    type: 'Annual',
    status: 'Approved',
    submittedAt: '27 Oct 2025, 14:00',
    submittedBy: 'James Kim',
    createdBy: 'James Kim',
    total: 15000000,
    approvedAmount: 15000000,
    events: 1,
    sections: [
      {
        id: 'ps6',
        type: 'event',
        name: 'Robotics Competition 2026',
        description: 'National robotics competition preparation and entry',
        items: [
          { id: 'bi8', name: 'Robot Components', category: 'Equipment', unit: 'Set', approvedQty: 5, approvedUnitPrice: 2000000, approvedAmount: 10000000, activeMonths: ['Mar', 'Apr', 'May'], notes: '' },
          { id: 'bi9', name: 'Competition Entry Fee', category: 'Event', unit: 'Team', approvedQty: 1, approvedUnitPrice: 5000000, approvedAmount: 5000000, activeMonths: ['May'], notes: '' },
        ],
      },
    ],
  },
  {
    id: 'bp9',
    title: 'Science Club FY 2026 Annual Plan',
    club: 'Science Club',
    cycle: 'FY 2026',
    type: 'Annual',
    status: 'Approved',
    submittedAt: '29 Oct 2025, 10:00',
    submittedBy: 'Lisa Nguyen',
    createdBy: 'Lisa Nguyen',
    total: 12000000,
    approvedAmount: 12000000,
    events: 3,
    sections: [],
  },
];

export interface AdjustmentRequest {
  id: string;
  code: string;
  club: string;
  planId: string;
  planTitle: string;
  requestType: string;
  requestedBy: string;
  submittedAt: string | null;
  status: 'Draft' | 'Submitted' | 'Approved' | 'Rejected';
  justification: string;
  items: AdjustmentItem[];
}

export interface AdjustmentItem {
  id: string;
  budgetItem: string;
  currentApproved: number;
  proposed: number;
  reason: string;
}

export const ADJUSTMENT_REQUESTS: AdjustmentRequest[] = [
  {
    id: 'ar1',
    code: 'ADJ-2026-001',
    club: 'Badminton Club',
    planId: 'bp1',
    planTitle: 'Badminton Club FY 2026 Annual Plan',
    requestType: 'Increase',
    requestedBy: 'Sarah Lee',
    submittedAt: '05 Aug 2026, 10:30',
    status: 'Submitted',
    justification: 'Tournament attendance exceeded projections. Additional shuttlecocks required.',
    items: [
      { id: 'ai1', budgetItem: 'Shuttlecocks', currentApproved: 1000000, proposed: 1500000, reason: 'Additional 50 tubes needed for quarter-finals' },
    ],
  },
  {
    id: 'ar2',
    code: 'ADJ-2026-002',
    club: 'Football Club',
    planId: 'bp2',
    planTitle: 'Football Club FY 2026 Annual Plan',
    requestType: 'Reallocation',
    requestedBy: 'Minh Nguyen',
    submittedAt: '01 Aug 2026, 09:00',
    status: 'Approved',
    justification: 'Reallocate from venue to equipment due to sponsorship covering venue.',
    items: [
      { id: 'ai2', budgetItem: 'Venue Rental', currentApproved: 5000000, proposed: 2000000, reason: 'Sponsor covers part of venue' },
      { id: 'ai3', budgetItem: 'Football Kits', currentApproved: 8000000, proposed: 11000000, reason: 'Additional kits for new members' },
    ],
  },
];

export interface EventRecord {
  id: string;
  name: string;
  club: string;
  type: 'Annual' | 'One-time' | 'Recurring';
  scheduleType: 'One-time' | 'Recurring';
  startDate: string;
  endDate: string;
  status: 'Draft' | 'Published' | 'In Progress' | 'Completed' | 'Cancelled';
  owner: string;
  linkedPlan: string;
  contributors: string[];
  milestones: Milestone[];
  tasks: Task[];
  threads: Thread[];
  description: string;
}

export interface Milestone {
  id: string;
  name: string;
  dueDate: string;
  status: 'Pending' | 'Completed';
  completedAt?: string;
}

export interface Task {
  id: string;
  title: string;
  assigner: string;
  assignee: string;
  dueDate: string;
  priority: 'Low' | 'Medium' | 'High';
  status: 'Open' | 'In Progress' | 'Completed';
}

export interface Thread {
  id: string;
  title: string;
  createdBy: string;
  createdAt: string;
  comments: Comment[];
}

export interface Comment {
  id: string;
  author: string;
  body: string;
  timestamp: string;
}

export const EVENTS: EventRecord[] = [
  {
    id: 'ev1',
    name: 'Annual Badminton Tournament 2026',
    club: 'Badminton Club',
    type: 'Annual',
    scheduleType: 'Recurring',
    startDate: '01 Aug 2026',
    endDate: '30 Aug 2026',
    status: 'In Progress',
    owner: 'Sarah Lee',
    linkedPlan: 'Badminton Club FY 2026 Annual Plan',
    contributors: ['Sarah Lee', 'Anna Tran'],
    description: 'Annual open badminton tournament for all members and invited guests.',
    milestones: [
      { id: 'm1', name: 'Registration Opens', dueDate: '01 Jul 2026', status: 'Completed', completedAt: '30 Jun 2026' },
      { id: 'm2', name: 'Registration Closes', dueDate: '25 Jul 2026', status: 'Completed', completedAt: '25 Jul 2026' },
      { id: 'm3', name: 'Draw Ceremony', dueDate: '28 Jul 2026', status: 'Completed', completedAt: '28 Jul 2026' },
      { id: 'm4', name: 'Finals Day', dueDate: '30 Aug 2026', status: 'Pending' },
    ],
    tasks: [
      { id: 't1', title: 'Book venue for finals', assigner: 'Sarah Lee', assignee: 'Anna Tran', dueDate: '20 Aug 2026', priority: 'High', status: 'In Progress' },
      { id: 't2', title: 'Prepare trophy and certificates', assigner: 'Sarah Lee', assignee: 'Sarah Lee', dueDate: '28 Aug 2026', priority: 'Medium', status: 'Open' },
      { id: 't3', title: 'Send reminder to participants', assigner: 'Sarah Lee', assignee: 'Anna Tran', dueDate: '15 Aug 2026', priority: 'Low', status: 'Completed' },
    ],
    threads: [
      {
        id: 'th1',
        title: 'Venue Logistics for Finals',
        createdBy: 'Sarah Lee',
        createdAt: '10 Aug 2026, 09:00',
        comments: [
          { id: 'cm1', author: 'Sarah Lee', body: 'Need to confirm court availability for 30 Aug. Please check with Sports Hall management.', timestamp: '10 Aug 2026, 09:00' },
          { id: 'cm2', author: 'Anna Tran', body: "I've contacted them. They confirmed 8 courts available from 8am to 6pm.", timestamp: '10 Aug 2026, 11:30' },
          { id: 'cm3', author: 'Sarah Lee', body: 'Great, please get the invoice to me so I can record it.', timestamp: '10 Aug 2026, 13:00' },
        ],
      },
      {
        id: 'th2',
        title: 'Prize Sponsorship Update',
        createdBy: 'Anna Tran',
        createdAt: '12 Aug 2026, 14:00',
        comments: [
          { id: 'cm4', author: 'Anna Tran', body: 'Sports World has agreed to sponsor trophies for top 3 places. Awaiting confirmation letter.', timestamp: '12 Aug 2026, 14:00' },
        ],
      },
    ],
  },
  {
    id: 'ev2',
    name: 'Football Club League Season Kickoff',
    club: 'Football Club',
    type: 'Annual',
    scheduleType: 'Recurring',
    startDate: '01 Sep 2026',
    endDate: '30 Nov 2026',
    status: 'Published',
    owner: 'Minh Nguyen',
    linkedPlan: 'Football Club FY 2026 Annual Plan',
    contributors: ['Minh Nguyen'],
    description: 'Internal league season with 8 teams, played across weekends.',
    milestones: [
      { id: 'm5', name: 'Team Registration Deadline', dueDate: '20 Aug 2026', status: 'Pending' },
      { id: 'm6', name: 'Opening Ceremony', dueDate: '01 Sep 2026', status: 'Pending' },
    ],
    tasks: [
      { id: 't4', title: 'Finalize team list', assigner: 'Minh Nguyen', assignee: 'Minh Nguyen', dueDate: '20 Aug 2026', priority: 'High', status: 'Open' },
    ],
    threads: [],
  },
  {
    id: 'ev3',
    name: 'Photography Exhibition 2026',
    club: 'Photography Club',
    type: 'Annual',
    scheduleType: 'One-time',
    startDate: '15 Sep 2026',
    endDate: '17 Sep 2026',
    status: 'Published',
    owner: 'John Pham',
    linkedPlan: 'Photography Club FY 2026 Annual Plan',
    contributors: ['John Pham', 'Linh Vo'],
    description: "Annual photography exhibition showcasing members' work.",
    milestones: [
      { id: 'm7', name: 'Submission Deadline', dueDate: '31 Aug 2026', status: 'Pending' },
    ],
    tasks: [
      { id: 't5', title: 'Book gallery space', assigner: 'John Pham', assignee: 'John Pham', dueDate: '22 Aug 2026', priority: 'High', status: 'Open' },
    ],
    threads: [],
  },
];

// ─── Invoice Types ─────────────────────────────────────────────────────────────
export type InvoiceStatus = 'Draft' | 'Pending Review' | 'Approved' | 'Rejected';

export interface InvoiceItem {
  id: string;
  budgetPlanItem: string | null;
  budgetPlanItemId: string | null;
  description: string;
  category: string;
  actualQty: number;
  unit: string;
  actualUnitPrice: number;
  actualAmount: number;
}

export interface InvoiceHistoryEntry {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: string;
  action: string;
  detail: string;
}

export interface Invoice {
  id: string;
  number: string;
  club: string;
  clubId: string;
  vendor: string;
  invoiceDate: string;
  submittedBy: string;
  submittedAt: string;
  declaredTotal: number;
  currency: string;
  status: InvoiceStatus;
  reviewedBy?: string;
  reviewNote?: string;
  reviewedAt?: string;
  budgetPlan: string;
  budgetPlanId: string;
  description?: string;
  internalNote?: string;
  file: string;
  items: InvoiceItem[];
  history: InvoiceHistoryEntry[];
}

export const INVOICES: Invoice[] = [
  // ── Badminton Club – primary example ────────────────────────────────────────
  {
    id: 'inv-bad-014',
    number: 'INV-BAD-2026-014',
    club: 'Badminton Club',
    clubId: 'c1',
    vendor: 'Sports World',
    invoiceDate: '10 Aug 2026',
    submittedBy: 'Sarah Lee',
    submittedAt: '11 Aug 2026, 09:00',
    declaredTotal: 11800000,
    currency: 'VND',
    status: 'Approved',
    reviewedBy: 'David Wong',
    reviewedAt: '12 Aug 2026, 14:30',
    reviewNote: 'Items verified. Refreshments approved as unplanned.',
    budgetPlan: 'Badminton Club FY 2026 Annual Plan',
    budgetPlanId: 'bp1',
    description: 'Tournament equipment and supplies for Annual Badminton Tournament 2026',
    file: 'sports-world-inv-bad-2026-014.pdf',
    items: [
      { id: 'ii-bad-014-1', budgetPlanItem: 'Shuttlecocks', budgetPlanItemId: 'bi1', description: 'Tournament shuttlecocks', category: 'Equipment', actualQty: 200, unit: 'Tube', actualUnitPrice: 10000, actualAmount: 2000000 },
      { id: 'ii-bad-014-2', budgetPlanItem: 'Badminton Rackets', budgetPlanItemId: 'bi2', description: 'Competition rackets', category: 'Equipment', actualQty: 10, unit: 'Piece', actualUnitPrice: 900000, actualAmount: 9000000 },
      { id: 'ii-bad-014-3', budgetPlanItem: null, budgetPlanItemId: null, description: 'Refreshments for participants', category: 'Operational', actualQty: 1, unit: 'Lump Sum', actualUnitPrice: 800000, actualAmount: 800000 },
    ],
    history: [
      { id: 'h1', timestamp: '11 Aug 2026, 09:00', actor: 'Sarah Lee', actorRole: 'Club Owner', action: 'Submitted for Review', detail: 'Invoice submitted for Financial Controller review.' },
      { id: 'h2', timestamp: '11 Aug 2026, 08:30', actor: 'Sarah Lee', actorRole: 'Club Owner', action: 'Document Uploaded', detail: 'Invoice document sports-world-inv-bad-2026-014.pdf uploaded.' },
      { id: 'h3', timestamp: '11 Aug 2026, 08:00', actor: 'Sarah Lee', actorRole: 'Club Owner', action: 'Draft Created', detail: 'Invoice draft created.' },
      { id: 'h4', timestamp: '12 Aug 2026, 13:45', actor: 'David Wong', actorRole: 'Financial Controller', action: 'Invoice Corrected', detail: 'Unit price for Competition rackets changed from VND 950,000 to VND 900,000.' },
      { id: 'h5', timestamp: '12 Aug 2026, 14:30', actor: 'David Wong', actorRole: 'Financial Controller', action: 'Approved & Imported', detail: 'Invoice approved and included in Actual Spending. Refreshments (VND 800,000) recorded as Unplanned Spending.' },
    ],
  },
  // ── Badminton Club – pending ─────────────────────────────────────────────────
  {
    id: 'inv-bad-022',
    number: 'INV-BAD-2026-022',
    club: 'Badminton Club',
    clubId: 'c1',
    vendor: 'Court Supplies Co.',
    invoiceDate: '17 Aug 2026',
    submittedBy: 'Anna Tran',
    submittedAt: '18 Aug 2026, 09:25',
    declaredTotal: 1000000,
    currency: 'VND',
    status: 'Pending Review',
    budgetPlan: 'Badminton Club FY 2026 Annual Plan',
    budgetPlanId: 'bp1',
    description: 'Court maintenance supplies',
    file: 'court-supplies-inv-bad-2026-022.pdf',
    items: [
      { id: 'ii-bad-022-1', budgetPlanItem: null, budgetPlanItemId: null, description: 'Court line tape', category: 'Equipment', actualQty: 5, unit: 'Roll', actualUnitPrice: 200000, actualAmount: 1000000 },
    ],
    history: [
      { id: 'h6', timestamp: '18 Aug 2026, 09:25', actor: 'Anna Tran', actorRole: 'Contributor', action: 'Submitted for Review', detail: 'Invoice submitted for Financial Controller review.' },
      { id: 'h7', timestamp: '18 Aug 2026, 09:10', actor: 'Anna Tran', actorRole: 'Contributor', action: 'Document Uploaded', detail: 'Invoice document uploaded.' },
      { id: 'h8', timestamp: '17 Aug 2026, 16:00', actor: 'Anna Tran', actorRole: 'Contributor', action: 'Draft Created', detail: 'Invoice draft created.' },
    ],
  },
  // ── Badminton Club – approved earlier ────────────────────────────────────────
  {
    id: 'inv-bad-019',
    number: 'INV-BAD-2026-019',
    club: 'Badminton Club',
    clubId: 'c1',
    vendor: 'Sports Arena',
    invoiceDate: '02 Aug 2026',
    submittedBy: 'Anna Tran',
    submittedAt: '03 Aug 2026, 09:00',
    declaredTotal: 9000000,
    currency: 'VND',
    status: 'Approved',
    reviewedBy: 'David Wong',
    reviewedAt: '04 Aug 2026, 11:30',
    reviewNote: 'All items verified.',
    budgetPlan: 'Badminton Club FY 2026 Annual Plan',
    budgetPlanId: 'bp1',
    file: 'sports-arena-inv-bad-2026-019.pdf',
    items: [
      { id: 'ii-bad-019-1', budgetPlanItem: 'Badminton Rackets', budgetPlanItemId: 'bi2', description: 'Competition rackets for club stock', category: 'Equipment', actualQty: 9, unit: 'Piece', actualUnitPrice: 1000000, actualAmount: 9000000 },
    ],
    history: [
      { id: 'h9', timestamp: '03 Aug 2026, 09:00', actor: 'Anna Tran', actorRole: 'Contributor', action: 'Submitted for Review', detail: 'Invoice submitted for review.' },
      { id: 'h10', timestamp: '02 Aug 2026, 15:00', actor: 'Anna Tran', actorRole: 'Contributor', action: 'Draft Created', detail: 'Invoice draft created.' },
      { id: 'h11', timestamp: '04 Aug 2026, 11:30', actor: 'David Wong', actorRole: 'Financial Controller', action: 'Approved & Imported', detail: 'Invoice approved and included in Actual Spending.' },
    ],
  },
  // ── Badminton Club – draft ────────────────────────────────────────────────────
  {
    id: 'inv-bad-003',
    number: 'INV-BAD-2026-003',
    club: 'Badminton Club',
    clubId: 'c1',
    vendor: '',
    invoiceDate: '19 Aug 2026',
    submittedBy: 'Sarah Lee',
    submittedAt: '',
    declaredTotal: 0,
    currency: 'VND',
    status: 'Draft',
    budgetPlan: 'Badminton Club FY 2026 Annual Plan',
    budgetPlanId: 'bp1',
    file: '',
    items: [],
    history: [
      { id: 'h12', timestamp: '19 Aug 2026, 10:00', actor: 'Sarah Lee', actorRole: 'Club Owner', action: 'Draft Created', detail: 'Invoice draft created.' },
    ],
  },
  // ── Football Club – pending ───────────────────────────────────────────────────
  {
    id: 'inv-fbl-015',
    number: 'INV-FBL-2026-015',
    club: 'Football Club',
    clubId: 'c2',
    vendor: 'Sports Direct VN',
    invoiceDate: '15 Aug 2026',
    submittedBy: 'Minh Nguyen',
    submittedAt: '16 Aug 2026, 08:30',
    declaredTotal: 8500000,
    currency: 'VND',
    status: 'Pending Review',
    budgetPlan: 'Football Club FY 2026 Annual Plan',
    budgetPlanId: 'bp2',
    description: 'Team jerseys for league season',
    file: 'sports-direct-inv-fbl-2026-015.pdf',
    items: [
      { id: 'ii-fbl-015-1', budgetPlanItem: 'Football Kits', budgetPlanItemId: 'bi3', description: 'Team jerseys set', category: 'Equipment', actualQty: 17, unit: 'Set', actualUnitPrice: 500000, actualAmount: 8500000 },
    ],
    history: [
      { id: 'h13', timestamp: '16 Aug 2026, 08:30', actor: 'Minh Nguyen', actorRole: 'Club Owner', action: 'Submitted for Review', detail: 'Invoice submitted for review.' },
      { id: 'h14', timestamp: '15 Aug 2026, 17:00', actor: 'Minh Nguyen', actorRole: 'Club Owner', action: 'Draft Created', detail: 'Invoice draft created.' },
    ],
  },
  // ── Football Club – approved ─────────────────────────────────────────────────
  {
    id: 'inv-fbl-010',
    number: 'INV-FBL-2026-010',
    club: 'Football Club',
    clubId: 'c2',
    vendor: 'Nike VN',
    invoiceDate: '05 Jul 2026',
    submittedBy: 'Minh Nguyen',
    submittedAt: '06 Jul 2026, 10:00',
    declaredTotal: 5000000,
    currency: 'VND',
    status: 'Approved',
    reviewedBy: 'David Wong',
    reviewedAt: '07 Jul 2026, 09:00',
    reviewNote: 'Approved.',
    budgetPlan: 'Football Club FY 2026 Annual Plan',
    budgetPlanId: 'bp2',
    file: 'nike-inv-fbl-2026-010.pdf',
    items: [
      { id: 'ii-fbl-010-1', budgetPlanItem: 'Football Kits', budgetPlanItemId: 'bi3', description: 'Training jerseys', category: 'Equipment', actualQty: 10, unit: 'Set', actualUnitPrice: 500000, actualAmount: 5000000 },
    ],
    history: [
      { id: 'h15', timestamp: '06 Jul 2026, 10:00', actor: 'Minh Nguyen', actorRole: 'Club Owner', action: 'Submitted for Review', detail: 'Invoice submitted.' },
      { id: 'h16', timestamp: '07 Jul 2026, 09:00', actor: 'David Wong', actorRole: 'Financial Controller', action: 'Approved & Imported', detail: 'Invoice approved and included in Actual Spending.' },
    ],
  },
  // ── Music Club – rejected ────────────────────────────────────────────────────
  {
    id: 'inv-mus-007',
    number: 'INV-MUS-2026-007',
    club: 'Music Club',
    clubId: 'c3',
    vendor: 'Sound & Stage',
    invoiceDate: '20 Jul 2026',
    submittedBy: 'Tuan Hoang',
    submittedAt: '21 Jul 2026, 14:00',
    declaredTotal: 6000000,
    currency: 'VND',
    status: 'Rejected',
    reviewedBy: 'David Wong',
    reviewedAt: '22 Jul 2026, 10:00',
    reviewNote: 'Missing itemized breakdown. Please resubmit with detailed line items.',
    budgetPlan: 'Music Club FY 2026 Annual Plan',
    budgetPlanId: 'bp3',
    description: 'Sound system for annual concert',
    file: 'sound-stage-inv-mus-2026-007.pdf',
    items: [
      { id: 'ii-mus-007-1', budgetPlanItem: 'Sound System Rental', budgetPlanItemId: 'bi5', description: 'Sound system rental for performance', category: 'Event', actualQty: 2, unit: 'Day', actualUnitPrice: 3000000, actualAmount: 6000000 },
    ],
    history: [
      { id: 'h17', timestamp: '21 Jul 2026, 14:00', actor: 'Tuan Hoang', actorRole: 'Club Owner', action: 'Submitted for Review', detail: 'Invoice submitted.' },
      { id: 'h18', timestamp: '22 Jul 2026, 10:00', actor: 'David Wong', actorRole: 'Financial Controller', action: 'Rejected', detail: 'Invoice rejected. Reason: Missing itemized breakdown. Please resubmit with detailed line items.' },
    ],
  },
  // ── Art Club – approved ──────────────────────────────────────────────────────
  {
    id: 'inv-art-004',
    number: 'INV-ART-2026-004',
    club: 'Art Club',
    clubId: 'c6',
    vendor: 'Art Supplies Co.',
    invoiceDate: '10 Jun 2026',
    submittedBy: 'Hana Park',
    submittedAt: '11 Jun 2026, 10:00',
    declaredTotal: 3500000,
    currency: 'VND',
    status: 'Approved',
    reviewedBy: 'David Wong',
    reviewedAt: '12 Jun 2026, 14:00',
    reviewNote: 'Approved.',
    budgetPlan: 'Art Club FY 2026 Annual Plan',
    budgetPlanId: 'bp7',
    file: 'art-supplies-inv-art-2026-004.pdf',
    items: [
      { id: 'ii-art-004-1', budgetPlanItem: 'Art Supplies', budgetPlanItemId: 'bi6', description: 'Acrylic paints and canvas sets', category: 'Equipment', actualQty: 15, unit: 'Set', actualUnitPrice: 200000, actualAmount: 3000000 },
      { id: 'ii-art-004-2', budgetPlanItem: null, budgetPlanItemId: null, description: 'Framing materials (unplanned)', category: 'Equipment', actualQty: 1, unit: 'Lump Sum', actualUnitPrice: 500000, actualAmount: 500000 },
    ],
    history: [
      { id: 'h19', timestamp: '11 Jun 2026, 10:00', actor: 'Hana Park', actorRole: 'Club Owner', action: 'Submitted for Review', detail: 'Invoice submitted.' },
      { id: 'h20', timestamp: '12 Jun 2026, 14:00', actor: 'David Wong', actorRole: 'Financial Controller', action: 'Approved & Imported', detail: 'Invoice approved. Framing materials recorded as Unplanned Spending.' },
    ],
  },
  // ── Robotics Club – pending ──────────────────────────────────────────────────
  {
    id: 'inv-rob-003',
    number: 'INV-ROB-2026-003',
    club: 'Robotics Club',
    clubId: 'c7',
    vendor: 'Tech Components Ltd.',
    invoiceDate: '14 Aug 2026',
    submittedBy: 'James Kim',
    submittedAt: '15 Aug 2026, 11:00',
    declaredTotal: 2100000,
    currency: 'VND',
    status: 'Pending Review',
    budgetPlan: 'Robotics Club FY 2026 Annual Plan',
    budgetPlanId: 'bp8',
    description: 'Robot components for competition',
    file: 'tech-components-inv-rob-2026-003.pdf',
    items: [
      { id: 'ii-rob-003-1', budgetPlanItem: 'Robot Components', budgetPlanItemId: 'bi8', description: 'Servo motors and sensors', category: 'Equipment', actualQty: 1, unit: 'Set', actualUnitPrice: 1900000, actualAmount: 1900000 },
      { id: 'ii-rob-003-2', budgetPlanItem: null, budgetPlanItemId: null, description: 'Adhesive and cables (misc)', category: 'Operational', actualQty: 1, unit: 'Lump Sum', actualUnitPrice: 200000, actualAmount: 200000 },
    ],
    history: [
      { id: 'h21', timestamp: '15 Aug 2026, 11:00', actor: 'James Kim', actorRole: 'Club Owner', action: 'Submitted for Review', detail: 'Invoice submitted.' },
      { id: 'h22', timestamp: '14 Aug 2026, 18:00', actor: 'James Kim', actorRole: 'Club Owner', action: 'Draft Created', detail: 'Invoice draft created.' },
    ],
  },
  // ── Robotics Club – approved ─────────────────────────────────────────────────
  {
    id: 'inv-rob-001',
    number: 'INV-ROB-2026-001',
    club: 'Robotics Club',
    clubId: 'c7',
    vendor: 'Micro Center VN',
    invoiceDate: '01 Apr 2026',
    submittedBy: 'James Kim',
    submittedAt: '02 Apr 2026, 09:00',
    declaredTotal: 6200000,
    currency: 'VND',
    status: 'Approved',
    reviewedBy: 'David Wong',
    reviewedAt: '03 Apr 2026, 10:00',
    reviewNote: 'Approved.',
    budgetPlan: 'Robotics Club FY 2026 Annual Plan',
    budgetPlanId: 'bp8',
    file: 'microcenter-inv-rob-2026-001.pdf',
    items: [
      { id: 'ii-rob-001-1', budgetPlanItem: 'Robot Components', budgetPlanItemId: 'bi8', description: 'Microcontrollers and chassis kits', category: 'Equipment', actualQty: 3, unit: 'Set', actualUnitPrice: 2000000, actualAmount: 6000000 },
      { id: 'ii-rob-001-2', budgetPlanItem: null, budgetPlanItemId: null, description: 'Soldering equipment (unplanned)', category: 'Equipment', actualQty: 1, unit: 'Set', actualUnitPrice: 200000, actualAmount: 200000 },
    ],
    history: [
      { id: 'h23', timestamp: '02 Apr 2026, 09:00', actor: 'James Kim', actorRole: 'Club Owner', action: 'Submitted for Review', detail: 'Invoice submitted.' },
      { id: 'h24', timestamp: '03 Apr 2026, 10:00', actor: 'David Wong', actorRole: 'Financial Controller', action: 'Approved & Imported', detail: 'Approved. Soldering equipment recorded as Unplanned Spending.' },
    ],
  },
];

export const CLUB_SPENDING = [
  { club: 'Badminton Club', clubId: 'c1', approvedBudget: 11000000, actualSpending: 11800000, pendingAmount: 1000000, unplannedActual: 800000, approvedInvoices: 2, pendingInvoices: 1, planStatus: 'Approved' },
  { club: 'Football Club', clubId: 'c2', approvedBudget: 36000000, actualSpending: 5000000, pendingAmount: 8500000, unplannedActual: 0, approvedInvoices: 1, pendingInvoices: 1, planStatus: 'Approved' },
  { club: 'Music Club', clubId: 'c3', approvedBudget: 18000000, actualSpending: 0, pendingAmount: 0, unplannedActual: 0, approvedInvoices: 0, pendingInvoices: 0, planStatus: 'Approved' },
  { club: 'Photography Club', clubId: 'c4', approvedBudget: 24000000, actualSpending: 21600000, pendingAmount: 0, unplannedActual: 0, approvedInvoices: 6, pendingInvoices: 0, planStatus: 'Approved' },
  { club: 'Gaming Club', clubId: 'c5', approvedBudget: 0, actualSpending: 0, pendingAmount: 0, unplannedActual: 0, approvedInvoices: 0, pendingInvoices: 0, planStatus: 'Submitted' },
  { club: 'Art Club', clubId: 'c6', approvedBudget: 8000000, actualSpending: 3500000, pendingAmount: 0, unplannedActual: 500000, approvedInvoices: 1, pendingInvoices: 0, planStatus: 'Approved' },
  { club: 'Robotics Club', clubId: 'c7', approvedBudget: 15000000, actualSpending: 6200000, pendingAmount: 2100000, unplannedActual: 200000, approvedInvoices: 1, pendingInvoices: 1, planStatus: 'Approved' },
  { club: 'Science Club', clubId: 'c8', approvedBudget: 12000000, actualSpending: 4800000, pendingAmount: 0, unplannedActual: 0, approvedInvoices: 3, pendingInvoices: 0, planStatus: 'Approved' },
];

export const SYSTEM_PARAMETERS = [
  { id: 'sp1', parameter: 'FISCAL_YEAR_START', value: '2026-01-01', type: 'Date', description: 'Start date of the current fiscal year', lastUpdated: '01 Jan 2026' },
  { id: 'sp2', parameter: 'DEFAULT_CURRENCY', value: 'VND', type: 'String', description: 'Default currency for all financial records', lastUpdated: '01 Jan 2025' },
  { id: 'sp3', parameter: 'BUDGET_SUBMISSION_DEADLINE', value: '31 Oct 2025', type: 'Date', description: 'Deadline for submitting budget plans', lastUpdated: '15 Sep 2025' },
  { id: 'sp4', parameter: 'MAX_INVOICE_FILE_SIZE', value: '10MB', type: 'String', description: 'Maximum file size for invoice attachments', lastUpdated: '01 Jan 2025' },
  { id: 'sp5', parameter: 'PLANNING_WINDOW_DAYS', value: '30', type: 'Integer', description: 'Duration of the annual planning window in days', lastUpdated: '01 Jan 2025' },
];

export const ACTION_LOGS = [
  { id: 'al1', dateTime: '18 Aug 2026, 09:25', admin: 'Anna Tran', action: 'Invoice Submitted', entity: 'INV-BAD-2026-022', details: 'Invoice submitted for Financial Controller review' },
  { id: 'al2', dateTime: '18 Aug 2026, 09:00', admin: 'System Admin', action: 'User Created', entity: 'Anna Tran', details: 'New contributor account created for Badminton Club' },
  { id: 'al3', dateTime: '17 Aug 2026, 16:30', admin: 'System Admin', action: 'Role Updated', entity: 'John Pham', details: 'Role confirmed as Club Owner for Photography Club' },
  { id: 'al4', dateTime: '16 Aug 2026, 11:00', admin: 'Michael Chen', action: 'Plan Approved', entity: 'bp4', details: 'Photography Club FY 2026 Annual Plan approved' },
  { id: 'al5', dateTime: '15 Aug 2026, 14:20', admin: 'Michael Chen', action: 'Plan Changes Requested', entity: 'bp6', details: 'Changes requested for Badminton Club Training Equipment plan' },
  { id: 'al6', dateTime: '12 Aug 2026, 14:30', admin: 'David Wong', action: 'Invoice Approved', entity: 'INV-BAD-2026-014', details: 'Invoice approved for Badminton Club, included in Actual Spending' },
];

export const formatVND = (amount: number) =>
  amount.toLocaleString('en-US') + ' VND';
