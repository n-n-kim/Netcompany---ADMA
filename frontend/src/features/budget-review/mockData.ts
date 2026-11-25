import type {
  EventSectionKey,
  ReviewAgendaRow,
  ReviewAnnualItem,
  ReviewBudgetItem,
  ReviewComment,
  ReviewContributor,
  ReviewDecision,
  ReviewEvent,
  ReviewFolder,
  ReviewPlan,
} from './types';

// Demo data for the Chairman review screens (until the review API exists).

const comment = (id: string, author: string, message: string, createdAt: string): ReviewComment => ({
  id,
  author,
  message,
  createdAt,
});

const sections = (all: ReviewDecision, overrides: Partial<Record<EventSectionKey, ReviewDecision>> = {}) => ({
  basic: all,
  recurrence: all,
  agenda: all,
  contributors: all,
  ...overrides,
});

type ItemSpec = [title: string, unitPrice: number, quantity: number, decision?: ReviewDecision, comments?: number];

/** Builds the folders of an event; item codes are numbered like BI-<folder><item>. */
function folders(eventKey: string, sessions: number, spec: Record<string, ItemSpec[]>): ReviewFolder[] {
  return Object.entries(spec).map(([name, items], f) => ({
    id: `${eventKey}-f${f + 1}`,
    name,
    items: items.map(([title, unitPrice, quantity, decision = 'APPROVED', comments = 0], i): ReviewBudgetItem => ({
      id: `${eventKey}-f${f + 1}-i${i + 1}`,
      code: `BI-${f + 2}${String(i + 1).padStart(2, '0')}`,
      title,
      unitPrice,
      quantity,
      sessionsIncluded: sessions,
      decision,
      comments: Array.from({ length: comments }, (_, c) =>
        comment(
          `${eventKey}-f${f + 1}-i${i + 1}-c${c + 1}`,
          c % 2 === 0 ? 'Linh Nguyen (Chairman)' : 'Nguyen Minh Anh (Club Owner)',
          c % 2 === 0 ? 'Please attach the vendor quotation for this line.' : 'Quotation attached, price is final.',
          '2026-11-02T09:30:00+07:00',
        ),
      ),
    })),
  }));
}

const defaultAgenda: ReviewAgendaRow[] = [
  { id: 'ag1', start: '18:00', end: '18:30', activity: 'Warm-up & court setup', location: 'Main hall', pic: 'Le Hoang Nam' },
  { id: 'ag2', start: '18:30', end: '20:30', activity: 'Training drills & matches', location: 'Courts 1–4', pic: 'Tran Thi Mai' },
  { id: 'ag3', start: '20:30', end: '21:00', activity: 'Cool-down & wrap-up', location: 'Main hall', pic: 'Nguyen Minh Anh' },
];

const defaultTeam: ReviewContributor[] = [
  { id: 'ct1', name: 'Nguyen Minh Anh', role: 'Lead Organizer (Club Owner)', responsibility: 'Overall execution and sponsor liaison.' },
  { id: 'ct2', name: 'Tran Thi Mai', role: 'Operations Coordinator', responsibility: 'Court scheduling and attendance.' },
];

interface EventSpec {
  key: string;
  code: string;
  title: string;
  frequencyLabel: string;
  timeSlot: string;
  startDate: string;
  endDate: string;
  sessionCount: number;
  rrule: string;
  location?: string;
  expectedParticipants?: number;
  description?: string;
  sections?: Record<EventSectionKey, ReviewDecision>;
  agenda?: ReviewAgendaRow[];
  contributors?: ReviewContributor[];
  items: Record<string, ItemSpec[]>;
}

function event(spec: EventSpec): ReviewEvent {
  return {
    id: spec.key,
    code: spec.code,
    title: spec.title,
    description: spec.description,
    location: spec.location ?? 'District Sports Hall — 125 Nguyen Du Street, Ben Thanh Ward, District 1, HCMC',
    expectedParticipants: spec.expectedParticipants ?? 40,
    frequencyLabel: spec.frequencyLabel,
    timeSlot: spec.timeSlot,
    startDate: spec.startDate,
    endDate: spec.endDate,
    sessionCount: spec.sessionCount,
    rrule: spec.rrule,
    agenda: spec.agenda ?? defaultAgenda,
    contributors: spec.contributors ?? defaultTeam,
    sections: spec.sections ?? sections('APPROVED'),
    folders: folders(spec.key, spec.sessionCount, spec.items),
  };
}

function annual(
  key: string,
  code: string,
  name: string,
  quantity: number,
  unitPrice: number,
  decision: ReviewDecision,
  comments = 0,
  vendor?: string,
): ReviewAnnualItem {
  return {
    id: key,
    code,
    name,
    vendor,
    quantity,
    unitPrice,
    decision,
    comments: Array.from({ length: comments }, (_, c) =>
      comment(`${key}-c${c + 1}`, 'Linh Nguyen (Chairman)', 'Can this be shared with the other clubs?', '2026-11-03T14:00:00+07:00'),
    ),
  };
}

/** Weekly club activities that are already approved (the plan's routine events). */
function routine(prefix: string, rows: Array<[title: string, sessions: number, perSession: number]>): ReviewEvent[] {
  return rows.map(([title, sessions, perSession], i) =>
    event({
      key: `${prefix}-e${i + 2}`,
      code: `EVT-2027-${String(i + 10).padStart(3, '0')}`,
      title,
      frequencyLabel: sessions > 1 ? 'Weekly (Sat)' : 'Once',
      timeSlot: '18:00 – 21:00',
      startDate: '2027-01-09',
      endDate: sessions > 1 ? '2027-12-25' : '2027-01-09',
      sessionCount: sessions,
      rrule: sessions > 1 ? 'FREQ=WEEKLY;BYDAY=SA;INTERVAL=1;UNTIL=20271225T110000Z' : 'FREQ=ONCE;DTSTART=20270109T110000Z',
      items: {
        'Venue & Logistics': [['Court rental', Math.round(perSession * 0.6), 1]],
        'Equipment & Operations': [['Shuttlecocks', Math.round(perSession * 0.25), 1]],
        'Catering & Entertainment': [['Water & snacks', Math.round(perSession * 0.15), 1]],
      },
    }),
  );
}

// ─── Neon Nights Badminton Club: the plan used in the walkthrough ─────────────

const tournament = event({
  key: 'nn-e1',
  code: 'EVT-2027-002',
  title: 'Annual Badminton Tournament 2027',
  description: 'Neon Nights Badminton Residency (FY2027) / Annual Badminton Tournament',
  location: 'District Sports Hall — 125 Nguyen Du Street, Ben Thanh Ward, District 1, HCMC',
  expectedParticipants: 120,
  frequencyLabel: 'Once (Sat)',
  timeSlot: '07:00 – 17:30',
  startDate: '2027-07-17',
  endDate: '2027-07-17',
  sessionCount: 1,
  rrule: 'FREQ=WEEKLY;BYDAY=SA;INTERVAL=1;UNTIL=20270717T180000Z',
  sections: sections('PENDING', { basic: 'APPROVED' }),
  agenda: [
    { id: 't1', start: '07:00', end: '08:00', activity: 'Venue & Court Preparation', description: 'Line marking, net tension calibration, A/V audio checks', location: 'Main Arena', pic: 'Le Hoang Nam (Logistics)' },
    { id: 't2', start: '08:00', end: '08:30', activity: 'Participant Check-in & Kit Distribution', description: 'Badge handouts, tournament kits, medical waiver forms', location: 'Lobby Entrance', pic: 'Tran Thi Mai (Operations)' },
    { id: 't3', start: '08:30', end: '12:00', activity: 'Group Stage Matches across 4 Courts', description: '32 initial round-robin singles & doubles fixtures', location: 'Courts 1, 2, 3, 4', pic: 'Tran Thi Mai + HCMC Referees' },
    { id: 't4', start: '12:00', end: '13:00', activity: 'Refreshment Break & Hydration Window', description: 'Light catered buffet & isotonic hydration for 200 pax', location: 'Dining Pavilion', pic: 'Le Hoang Nam + GreenFood' },
    { id: 't5', start: '13:00', end: '16:30', activity: 'Knockout Bracket & Semi-finals', description: 'Direct elimination across Beginner & Intermediate flights', location: 'Courts 1 & 2', pic: 'Tran Thi Mai' },
    { id: 't6', start: '16:30', end: '17:30', activity: 'Championship Finals', description: 'Center court showcase with live commentary', location: 'Center Court', pic: 'Nguyen Minh Anh (Lead)' },
  ],
  contributors: [
    { id: 'c1', name: 'Nguyen Minh Anh', role: 'Lead Organizer (Club Owner)', responsibility: 'Direct overall tournament execution & sponsor liaison.' },
    { id: 'c2', name: 'Tran Thi Mai', role: 'Operations & Referee Coordinator', responsibility: 'Court scheduling, referee verification and score logging.' },
    { id: 'c3', name: 'Le Hoang Nam', role: 'Logistics & Equipment Lead', responsibility: 'Shuttlecock inventory, medical kits & catering setup.' },
    { id: 'c4', name: 'Pham Quoc Bao', role: 'Media & Livestream Lead', responsibility: 'Hall sound system, scoring LED & ceremony photos.' },
  ],
  items: {
    'Venue & Logistics': [
      ['Tournament venue', 18_000_000, 1, 'PENDING', 2],
      ['Court preparation', 5_000_000, 1],
    ],
    'Event Equipment': [
      ['Tournament shuttlecocks (tubes)', 250_000, 40],
      ['Scoring LED boards', 1_500_000, 4],
      ['First-aid & medical kits', 500_000, 4],
    ],
    'Personnel & Services': [['Certified referees', 1_200_000, 10, 'PENDING', 1]],
    'Catering & Operations': [
      ['Catered lunch buffet', 150_000, 200],
      ['Isotonic drinks', 20_000, 250],
    ],
  },
});

const neonNights: ReviewPlan = {
  id: 'plan-neon-nights',
  code: 'BP-2027-014',
  club: { id: 'club-bad', name: 'Neon Nights Badminton Club', code: 'BAD', ownerName: 'Nguyen Minh Anh' },
  fiscalYear: 2027,
  versionNo: 2,
  submittedAt: '2026-10-28T10:15:00+07:00',
  status: 'IN_REVIEW',
  events: [
    tournament,
    ...routine('nn', [
      ['Weekly Badminton Training', 50, 720_000],
      ['New Member Orientation Q1 & Q3', 2, 4_100_000],
      ['Inter-club Friendly Match', 4, 3_950_000],
      ['Summer Solstice Festival & BBQ Gala', 1, 14_000_000],
      ['Autumn Junior Cup Workshop', 1, 7_500_000],
      ['Year-end Internal League', 6, 3_083_333],
      ['Charity Mixed Doubles Open', 1, 9_000_000],
      ['Quarterly Skills Assessment Camp', 4, 1_125_000],
    ]),
  ],
  annualPurchases: [
    annual('nn-a1', 'AP-101', 'Tournament venue deposit', 1, 18_000_000, 'APPROVED', 2, 'District Sports Hall'),
    annual('nn-a2', 'AP-102', 'Shuttlecocks Box (2000 pcs)', 200, 43_750, 'PENDING', 1, 'Yonex Vietnam'),
    annual('nn-a3', 'AP-103', 'Court Lighting System', 16, 2_812_500, 'PENDING', 3, 'Rang Dong Lighting'),
  ],
};

// ─── The other clubs ──────────────────────────────────────────────────────────

const football: ReviewPlan = {
  id: 'plan-thunder-fc',
  code: 'BP-2027-015',
  club: { id: 'club-fbl', name: 'Thunder Football Club', code: 'FBL', ownerName: 'Do Van Hung' },
  fiscalYear: 2027,
  versionNo: 1,
  submittedAt: '2026-11-02T16:40:00+07:00',
  status: 'PENDING_REVIEW',
  events: [
    event({
      key: 'fc-e1',
      code: 'EVT-2027-031',
      title: 'Weekly 7-a-side League',
      frequencyLabel: 'Weekly (Sun)',
      timeSlot: '16:00 – 18:00',
      startDate: '2027-01-10',
      endDate: '2027-11-28',
      sessionCount: 47,
      rrule: 'FREQ=WEEKLY;BYDAY=SU;INTERVAL=1;UNTIL=20271128T110000Z',
      sections: sections('PENDING'),
      items: {
        'Venue & Logistics': [['Pitch rental', 900_000, 1, 'PENDING']],
        'Equipment & Operations': [['Match balls', 450_000, 2, 'PENDING'], ['Bibs & cones', 300_000, 1, 'PENDING']],
      },
    }),
    event({
      key: 'fc-e2',
      code: 'EVT-2027-032',
      title: 'Thunder Cup 2027',
      frequencyLabel: 'Once (Sat)',
      timeSlot: '07:00 – 18:00',
      startDate: '2027-05-15',
      endDate: '2027-05-15',
      sessionCount: 1,
      rrule: 'FREQ=ONCE;DTSTART=20270515T000000Z',
      sections: sections('PENDING'),
      items: {
        'Venue & Logistics': [['Stadium rental', 25_000_000, 1, 'PENDING']],
        'Marketing & Prizes': [['Trophies & medals', 6_000_000, 1, 'PENDING']],
      },
    }),
  ],
  annualPurchases: [annual('fc-a1', 'AP-201', 'Team jerseys', 30, 350_000, 'PENDING', 0, 'Kamito')],
};

const music: ReviewPlan = {
  id: 'plan-harmony',
  code: 'BP-2027-016',
  club: { id: 'club-mus', name: 'Harmony Music Club', code: 'MUS', ownerName: 'Vo Thanh Truc' },
  fiscalYear: 2027,
  versionNo: 1,
  submittedAt: '2026-10-25T09:05:00+07:00',
  status: 'CHANGES_REQUESTED',
  events: [
    event({
      key: 'mu-e1',
      code: 'EVT-2027-041',
      title: 'Spring Acoustic Night',
      frequencyLabel: 'Once (Fri)',
      timeSlot: '19:00 – 22:00',
      startDate: '2027-03-19',
      endDate: '2027-03-19',
      sessionCount: 1,
      rrule: 'FREQ=ONCE;DTSTART=20270319T120000Z',
      sections: sections('APPROVED', { agenda: 'CHANGE_REQUESTED' }),
      items: {
        'Venue & Logistics': [['Auditorium rental', 12_000_000, 1, 'CHANGE_REQUESTED', 2]],
        'Equipment & Operations': [['Sound system', 8_000_000, 1]],
      },
    }),
  ],
  annualPurchases: [annual('mu-a1', 'AP-301', 'Digital piano', 1, 22_000_000, 'CHANGE_REQUESTED', 1, 'Viet Thuong Music')],
};

const photography: ReviewPlan = {
  id: 'plan-lens-light',
  code: 'BP-2027-017',
  club: { id: 'club-pho', name: 'Lens & Light Photography Club', code: 'PHO', ownerName: 'Bui Khanh Linh' },
  fiscalYear: 2027,
  versionNo: 1,
  submittedAt: '2026-10-20T11:20:00+07:00',
  status: 'APPROVED',
  events: routine('ph', [
    ['Monthly Photo Walk', 12, 1_500_000],
    ['Year-end Exhibition', 1, 18_000_000],
  ]),
  annualPurchases: [annual('ph-a1', 'AP-401', 'Studio lighting kit', 2, 6_500_000, 'APPROVED')],
};

const robotics: ReviewPlan = {
  id: 'plan-robotics',
  code: 'BP-2027-018',
  club: { id: 'club-rob', name: 'Robotics Lab', code: 'ROB', ownerName: 'Ngo Quang Huy' },
  fiscalYear: 2027,
  versionNo: 1,
  submittedAt: '2026-10-18T08:00:00+07:00',
  status: 'REJECTED',
  events: routine('rb', [['Robot Combat Championship', 1, 95_000_000]]),
  annualPurchases: [annual('rb-a1', 'AP-501', '3D printer farm', 6, 18_000_000, 'CHANGE_REQUESTED', 2)],
};

const gaming: ReviewPlan = {
  id: 'plan-pixel-gaming',
  code: 'BP-2027-019',
  club: { id: 'club-gam', name: 'Pixel Gaming Club', code: 'GAM', ownerName: 'Ly Gia Bao' },
  fiscalYear: 2027,
  versionNo: 1,
  submittedAt: null,
  status: 'NOT_SUBMITTED',
  events: [],
  annualPurchases: [],
};

export const REVIEW_PLANS: ReviewPlan[] = [neonNights, football, music, photography, robotics, gaming];
