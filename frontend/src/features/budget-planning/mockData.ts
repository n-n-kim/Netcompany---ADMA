import type {
  SetupPlan,
  BudgetEvent,
  PlanStatus,
  AnnualPurchaseItem,
} from './types';

// ─── Mock Venue Images (placeholder URLs) ─────────────────────────────────────

const VENUE_1 = {
  id: 'v1',
  name: 'Sân Đêm After Dark Arena',
  address: 'Địa điểm: Tầng 3, Trung tâm Thể thao Quận 7',
  imageUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=400&h=220&fit=crop&auto=format',
};

const VENUE_2 = {
  id: 'v2',
  name: 'Sân After Dark Arena / NTĐ Cầu Giấy',
  address: 'Địa điểm: Sân After Dark Arena / NTĐ Cầu Giấy, 35 Trần Quý Kiên, Cầu Giấy, Hà Nội',
  imageUrl: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=400&h=220&fit=crop&auto=format',
};

// ─── Mock Data ────────────────────────────────────────────────────────────────

export const MOCK_SETUP_PLAN: SetupPlan = {
  id: 'plan-2026-001',
  fiscalYear: 2026,
  status: 'DRAFT',
  deadline: '2025-12-15',
  daysRemaining: 3,
  submittedTo: 'Chairman',

  events: [
    {
      id: 'evt-001',
      name: 'Neon Nights Residency',
      category: 'Sinh hoạt CLB Hàng tuần',
      frequency: 'WEEKLY',
      frequencyLabel: 'Weekly (Friday)',
      dateStart: 'Jan 05',
      dateEnd: 'Dec 27',
      status: 'ACTIVE',
      items: 5,
      summary: {
        type: 'FIXED',
        status: 'ACTIVE',
        frequency: 'Thứ 6 hàng tuần',
        timeRange: '21:00 – 02:00',
        budgetPerSession: 1150000,
        annualBudget: 59800000,
        sessionsPerYear: 52,
        venue: VENUE_1,
      },
      monthGroups: [
        {
          month: 'JANUARY 2026',
          sessionsCount: 4,
          label: '4 Buổi cố định',
          monthlyBudget: 4600000,
          sessions: [
            {
              id: 's1', date: 'Jan 05, 2026', startTime: '21:00', endTime: '02:00',
              budget: 1150000, items: 5, status: 'PLANNED',
            },
            {
              id: 's2', date: 'Jan 12, 2026', startTime: '21:00', endTime: '02:00',
              budget: 1150000, items: 5, status: 'PLANNED',
            },
            {
              id: 's3', date: 'Jan 19, 2026', startTime: '21:00', endTime: '02:00',
              budget: 1150000, items: 5, status: 'PLANNED',
            },
            {
              id: 's4', date: 'Jan 26, 2026', startTime: '21:00', endTime: '02:00',
              budget: 1150000, items: 5, status: 'PLANNED',
            },
          ],
        },
        {
          month: 'FEBRUARY 2026',
          sessionsCount: 4,
          label: '4 Buổi cố định',
          monthlyBudget: 4600000,
          sessions: [
            {
              id: 's5', date: 'Feb 02, 2026', startTime: '21:00', endTime: '02:00',
              budget: 1150000, items: 5, status: 'PLANNED',
            },
            {
              id: 's6', date: 'Feb 09, 2026', startTime: '21:00', endTime: '02:00',
              budget: 1150000, items: 5, status: 'PLANNED',
            },
            {
              id: 's7', date: 'Feb 16, 2026', startTime: '21:00', endTime: '02:00',
              budget: 1150000, items: 5, status: 'PLANNED',
            },
            {
              id: 's8', date: 'Feb 23, 2026', startTime: '21:00', endTime: '02:00',
              budget: 1150000, items: 5, status: 'PLANNED',
            },
          ],
        },
      ],
    },
    {
      id: 'evt-002',
      name: 'Summer Solstice Festival',
      category: 'Giải Hạ Mở Rộng',
      frequency: 'ANNUAL',
      frequencyLabel: 'Annual',
      dateStart: 'Jun 21',
      dateEnd: 'Jun 23',
      status: 'DRAFT',
      items: 4,
      summary: {
        type: 'TOURNAMENT',
        status: 'READY',
        duration: '3 Ngày thi đấu',
        budgetPerDay: 19566667,
        annualBudget: 58700000,
        categories: 4,
        venue: VENUE_2,
      },
      monthGroups: [
        {
          month: 'JUNE 2026',
          sessionsCount: 3,
          label: '3 Ngày thi đấu',
          monthlyBudget: 58700000,
          sessions: [
            {
              id: 's9', date: 'Jun 21, 2026', startTime: '08:00', endTime: '22:00',
              budget: 19566667, items: 4, status: 'DRAFT',
            },
            {
              id: 's10', date: 'Jun 22, 2026', startTime: '08:00', endTime: '22:00',
              budget: 19566667, items: 4, status: 'DRAFT',
            },
            {
              id: 's11', date: 'Jun 23, 2026', startTime: '08:00', endTime: '22:00',
              budget: 19566666, items: 4, status: 'DRAFT',
            },
          ],
        },
      ],
    },
    {
      id: 'evt-003',
      name: 'Winter Championship',
      category: 'Giải Đấu Mùa Đông',
      frequency: 'ANNUAL',
      frequencyLabel: 'Annual',
      dateStart: 'Dec 10',
      dateEnd: 'Dec 14',
      status: 'PLANNED',
      items: 6,
      summary: {
        type: 'TOURNAMENT',
        status: 'PLANNED',
        duration: '5 Ngày thi đấu',
        budgetPerDay: 15000000,
        annualBudget: 75000000,
        categories: 6,
        venue: VENUE_1,
      },
      monthGroups: [],
    },
  ],

  annualPurchases: [
    {
      id: 'ap-001',
      name: 'Pioneer CDJ-3000 Multi Player',
      category: 'Hardware',
      quantity: 4,
      unitPrice: 2499000,
      totalPrice: 9996000,
      items: 5,
      status: 'PLANNED',
      breakdown: {
        id: 'bd-001',
        name: 'VENUE & LOGISTICS',
        icon: 'folder',
        lineItems: [
          {
            id: 'li-001', lineNo: 1,
            title: 'Venue Rental',
            titleVi: 'Thuê toàn bộ lô hợp sân',
            description: 'Full day booking including setup time',
            vendors: ['District Sports Complex'],
            dependOnParticipant: false,
            quantity: 1, unitPrice: 150000000, total: 150000000,
          },
          {
            id: 'li-002', lineNo: 3,
            title: 'A/V Equipment',
            titleVi: 'Hệ thống âm thanh & ánh sáng chuyên dụng',
            description: 'Projectors, screens, PA system, lighting',
            vendors: ['SoundWave AV Pro'],
            dependOnParticipant: false,
            quantity: 1, unitPrice: 45000000, total: 45000000,
          },
          {
            id: 'li-003', lineNo: 5,
            title: 'Photography',
            titleVi: 'Ghi hình khoảnh khắc thể thao & hậu kỳ',
            description: '2 photographers, full event coverage',
            vendors: ['Ky Nguyen Studio'],
            dependOnParticipant: false,
            quantity: 1, unitPrice: 18000000, total: 18000000,
          },
        ],
      },
    },
    {
      id: 'ap-002',
      name: 'Atmospheric Haze Fluid (5G)',
      category: 'Consumables',
      quantity: 24,
      unitPrice: 45000,
      totalPrice: 1080000,
      items: 3,
      status: 'DRAFT',
      breakdown: {
        id: 'bd-002',
        name: 'MARKETING & PROMOTION',
        icon: 'marketing',
        lineItems: [
          {
            id: 'li-004', lineNo: 1,
            title: 'Social Media Campaign',
            titleVi: 'Chiến dịch mạng xã hội',
            description: 'Instagram, TikTok, Facebook ads — 4 week burst',
            vendors: ['DigitalEdge Agency'],
            dependOnParticipant: false,
            quantity: 1, unitPrice: 22000000, total: 22000000,
          },
          {
            id: 'li-005', lineNo: 2,
            title: 'Printed Banners & Backdrops',
            titleVi: 'In ấn banner & phông nền sự kiện',
            description: 'Large format print, 6 banners, 2 step-and-repeat',
            vendors: ['PrintMaster HCM'],
            dependOnParticipant: false,
            quantity: 8, unitPrice: 1500000, total: 12000000,
          },
        ],
      },
    },
    {
      id: 'ap-003',
      name: 'Venue PA System Maintenance Contract',
      category: 'Services',
      quantity: 1,
      unitPrice: 12000000,
      totalPrice: 12000000,
      items: undefined,
      status: 'ACTIVE',
      breakdown: {
        id: 'bd-003',
        name: 'EQUIPMENT & TECHNICAL',
        icon: 'equipment',
        lineItems: [
          {
            id: 'li-006', lineNo: 1,
            title: 'DJ Controller Set',
            titleVi: 'Bộ DJ Controller chuyên nghiệp',
            description: 'Pioneer DDJ-FLX10 + flight case',
            vendors: ['Juno Records VN'],
            dependOnParticipant: false,
            quantity: 2, unitPrice: 35000000, total: 70000000,
          },
          {
            id: 'li-007', lineNo: 2,
            title: 'Lighting Rig (Rental/Year)',
            titleVi: 'Hệ thống đèn sân khấu thuê theo năm',
            description: 'Moving heads, LED strips, fogger — annual contract',
            vendors: ['StageLight Pro', 'AudioViet'],
            dependOnParticipant: false,
            quantity: 1, unitPrice: 48000000, total: 48000000,
          },
          {
            id: 'li-008', lineNo: 3,
            title: 'Participant Wristbands',
            titleVi: 'Vòng tay nhận dạng tham dự viên',
            description: 'RFID wristbands, colour-coded per tier',
            vendors: ['BandIt Solutions'],
            dependOnParticipant: true,
            quantity: 500, unitPrice: 25000, total: 12500000,
          },
        ],
      },
    },
    {
      id: 'ap-004',
      name: 'Club Uniforms (Full Set)',
      category: 'Apparel',
      quantity: 50,
      unitPrice: 850000,
      totalPrice: 42500000,
      items: undefined,
      status: 'DRAFT',
    },
  ],
};

