/**
 * Demo history: WIPES every planning / review / operation / expense row (keeps club, user, vendor, sessions),
 * then seeds FY2022–FY2026 (closed + operating) and FY2027 (planning).
 *
 * - Snapshots, review targets and carried approvals come from the backend's own helpers
 *   (PlanDataService.snapshot, listTargets, carriableApprovals), so every round opens like a real one.
 * - Rounds are written with their historical dates (the services refuse past windows / past dates).
 * - FY2026 is operating: past sessions completed / cancelled, December packed with sessions + workspace.
 *
 * Run: npx ts-node -r tsconfig-paths/register src/scripts/seed-history.ts
 */
import 'reflect-metadata';
process.env.DISABLE_JOBS = 'true';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from 'src/modules/app/app.module';
import { BudgetPlan } from 'src/modules/budget-plan/entities/budget-plan.entity';
import { PlanDataService, type PlanSnapshot } from 'src/common/access/plan-data.service';
import { carriableApprovals, listTargets, type ReviewItemLike } from 'src/modules/review/services/review-state';

// ─── basics ──────────────────────────────────────────────────────────────────

const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const CURRENT = Number(TODAY.slice(0, 4)); // operating year
const YEARS = [CURRENT - 4, CURRENT - 3, CURRENT - 2, CURRENT - 1, CURRENT];
const PLANNING = CURRENT + 1;

let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const round1000 = (n: number) => Math.round(n / 1000) * 1000;
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isoDow = (d: Date) => d.getDay() || 7; // 1 = Mon … 7 = Sun
/** timestamp in Vietnam time */
const at = (date: string, time = '09:00') => `${date}T${time}:00+07:00`;
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};

type Mode = 'FIXED' | 'PER_PARTICIPANT';
type ItemT = { cat: string; name: string; unit: string; price: number; mode: Mode; qty: number; vendor?: string };
type EventT = {
  title: string;
  description: string;
  location: string;
  participants: number;
  frequency: 'ONCE' | 'WEEKLY' | 'MONTHLY';
  rule?: Record<string, unknown>;
  /** MM-DD */
  from: string;
  to?: string;
  start: string;
  end: string;
  items: ItemT[];
  agenda?: Array<[string, string, string]>;
};
type AnnualT = { name: string; unit: string; price: number; qty: number; month: number; vendor?: string };

function datesOf(e: EventT, year: number): string[] {
  const from = `${year}-${e.from}`;
  if (e.frequency === 'ONCE') return [from];
  const to = `${year}-${e.to}`;
  const out: string[] = [];
  if (e.frequency === 'WEEKLY') {
    const days = e.rule!.byWeekdays as number[];
    for (let d = new Date(`${from}T00:00:00`); iso(d) <= to; d.setDate(d.getDate() + 1)) if (days.includes(isoDow(d))) out.push(iso(d));
    return out;
  }
  // MONTHLY, NTH_WEEKDAY
  const pos = e.rule!.bySetPos as number;
  const wd = e.rule!.byWeekday as number;
  for (let m = Number(e.from.slice(0, 2)); m <= Number(e.to!.slice(0, 2)); m++) {
    const days: string[] = [];
    for (let d = new Date(year, m - 1, 1); d.getMonth() === m - 1; d.setDate(d.getDate() + 1)) if (isoDow(d) === wd) days.push(iso(d));
    const pick = pos === -1 ? days[days.length - 1] : days[pos - 1];
    if (pick && pick >= from && pick <= to) out.push(pick);
  }
  return out;
}

const weekly = (byWeekdays: number[]) => ({ interval: 1, byWeekdays });
const nth = (bySetPos: number, byWeekday: number) => ({ interval: 1, monthlyMode: 'NTH_WEEKDAY', bySetPos, byWeekday });

// ─── what every club does ────────────────────────────────────────────────────

const VENDORS = [
  { name: 'Saigon Sports Center', contact: 'Ms. Lan', phone: '0283 822 1188', email: 'booking@saigonsports.vn' },
  { name: 'Hoa Sen Catering', contact: 'Mr. Tuan', phone: '0909 123 456', email: 'order@hoasencatering.vn' },
  { name: 'Lumen Stage & Sound', contact: 'Mr. Khoa', phone: '0912 345 678', email: 'hello@lumenstage.vn' },
  { name: 'PrintLab District 3', contact: 'Ms. Mai', phone: '0283 930 2020', email: 'print@printlab.vn' },
  { name: 'Vina Trophy', contact: 'Mr. Dung', phone: '0988 777 222', email: 'sales@vinatrophy.vn' },
];

const CLUBS: Record<string, { code: string; events: EventT[]; annual: AnnualT[]; december: EventT[] }> = {
  'Badminton Club': {
    code: 'BAD',
    events: [
      { title: 'Weekly Training', description: 'Tuesday and Thursday training for every level.', location: 'Saigon Sports Center, Court 3-4', participants: 20, frequency: 'WEEKLY', rule: weekly([2, 4]), from: '02-01', to: '12-31', start: '18:00', end: '20:00',
        items: [
          { cat: 'Venue', name: 'Court rental', unit: 'session', price: 600000, mode: 'FIXED', qty: 1, vendor: 'Saigon Sports Center' },
          { cat: 'Equipment', name: 'Shuttlecocks', unit: 'tube', price: 250000, mode: 'FIXED', qty: 2 },
          { cat: 'Food & Drinks', name: 'Drinking water', unit: 'person', price: 10000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Monthly Friendly Match', description: 'Third Saturday: friendly doubles against partner companies.', location: 'Saigon Sports Center', participants: 30, frequency: 'MONTHLY', rule: nth(3, 6), from: '03-01', to: '11-30', start: '08:00', end: '11:30',
        items: [
          { cat: 'Venue', name: 'Court rental (6 courts)', unit: 'session', price: 1800000, mode: 'FIXED', qty: 1, vendor: 'Saigon Sports Center' },
          { cat: 'Food & Drinks', name: 'Refreshments', unit: 'person', price: 35000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Annual Badminton Tournament', description: 'One-day company tournament: singles, doubles, mixed.', location: 'Phu Tho Indoor Stadium', participants: 64, frequency: 'ONCE', from: '11-21', start: '07:30', end: '17:30',
        items: [
          { cat: 'Venue', name: 'Stadium rental', unit: 'day', price: 15000000, mode: 'FIXED', qty: 1 },
          { cat: 'Prizes', name: 'Trophies and medals', unit: 'set', price: 8000000, mode: 'FIXED', qty: 1, vendor: 'Vina Trophy' },
          { cat: 'Food & Drinks', name: 'Lunch', unit: 'person', price: 90000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
          { cat: 'Operations', name: 'Referees', unit: 'day', price: 3000000, mode: 'FIXED', qty: 1 },
        ],
        agenda: [['07:30', '08:00', 'Check-in and warm-up'], ['08:00', '12:00', 'Group stage'], ['13:00', '16:30', 'Knock-out rounds'], ['16:30', '17:30', 'Finals and awards']] },
      { title: 'Beginner Class', description: 'Saturday class for new players with a coach.', location: 'Saigon Sports Center, Court 1', participants: 14, frequency: 'WEEKLY', rule: weekly([6]), from: '03-01', to: '10-31', start: '09:00', end: '10:30',
        items: [
          { cat: 'Venue', name: 'Court rental', unit: 'session', price: 300000, mode: 'FIXED', qty: 1, vendor: 'Saigon Sports Center' },
          { cat: 'Operations', name: 'Coach fee', unit: 'session', price: 500000, mode: 'FIXED', qty: 1 },
        ] },
      { title: 'Club Committee Meeting', description: 'First Monday: plan the month and review the budget.', location: 'Meeting Room Hanoi, Floor 5', participants: 8, frequency: 'MONTHLY', rule: nth(1, 1), from: '01-01', to: '12-31', start: '12:00', end: '13:00',
        items: [{ cat: 'Food & Drinks', name: 'Lunch boxes', unit: 'person', price: 60000, mode: 'PER_PARTICIPANT', qty: 1 }] },
      { title: 'Company Sports Day', description: 'Badminton corner at the company sports day.', location: 'Tao Dan Park', participants: 50, frequency: 'ONCE', from: '05-16', start: '07:00', end: '12:00',
        items: [
          { cat: 'Equipment', name: 'Portable nets and rackets', unit: 'set', price: 2500000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Breakfast and drinks', unit: 'person', price: 50000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
        ] },
    ],
    annual: [
      { name: 'Rackets for new members', unit: 'piece', price: 900000, qty: 6, month: 3 },
      { name: 'Club jerseys', unit: 'piece', price: 250000, qty: 25, month: 4 },
    ],
    december: [
      { title: 'Christmas Social Play', description: 'Relaxed Saturday play for members and families in December.', location: 'Saigon Sports Center', participants: 30, frequency: 'WEEKLY', rule: weekly([6]), from: '12-05', to: '12-26', start: '08:30', end: '11:00',
        items: [
          { cat: 'Venue', name: 'Court rental', unit: 'session', price: 1200000, mode: 'FIXED', qty: 1, vendor: 'Saigon Sports Center' },
          { cat: 'Food & Drinks', name: 'Christmas snacks', unit: 'person', price: 40000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
        ] },
      { title: 'Year-end Mixed Doubles Cup', description: 'Mixed doubles cup closing the season.', location: 'Phu Tho Indoor Stadium', participants: 40, frequency: 'ONCE', from: '12-13', start: '08:00', end: '16:00',
        items: [
          { cat: 'Venue', name: 'Stadium rental', unit: 'day', price: 9000000, mode: 'FIXED', qty: 1 },
          { cat: 'Prizes', name: 'Cups', unit: 'set', price: 4000000, mode: 'FIXED', qty: 1, vendor: 'Vina Trophy' },
          { cat: 'Food & Drinks', name: 'Lunch', unit: 'person', price: 90000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
        ] },
    ],
  },
  'Football Club': {
    code: 'FBL',
    events: [
      { title: 'Weekly Futsal', description: 'Wednesday evening futsal, two teams rotating.', location: 'Thong Nhat Futsal Pitch', participants: 16, frequency: 'WEEKLY', rule: weekly([3]), from: '01-15', to: '12-31', start: '18:30', end: '20:30',
        items: [
          { cat: 'Venue', name: 'Pitch rental', unit: 'session', price: 900000, mode: 'FIXED', qty: 1 },
          { cat: 'Equipment', name: 'Balls and bibs wear', unit: 'session', price: 150000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Isotonic drinks', unit: 'person', price: 15000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Summer Training Camp', description: 'Weekend camp with a licensed coach.', location: 'Vung Tau Sports Park', participants: 30, frequency: 'ONCE', from: '07-11', start: '07:00', end: '18:00',
        items: [
          { cat: 'Operations', name: 'Licensed coach', unit: 'day', price: 5000000, mode: 'FIXED', qty: 1 },
          { cat: 'Transport', name: 'Coach bus', unit: 'trip', price: 6000000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Meals', unit: 'person', price: 150000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
        ] },
      { title: 'Inter-company Football Cup', description: 'Eight companies, one day, one cup.', location: 'Thong Nhat Stadium', participants: 64, frequency: 'ONCE', from: '10-17', start: '07:00', end: '17:00',
        items: [
          { cat: 'Venue', name: 'Stadium rental', unit: 'day', price: 20000000, mode: 'FIXED', qty: 1 },
          { cat: 'Prizes', name: 'Trophies', unit: 'set', price: 6000000, mode: 'FIXED', qty: 1, vendor: 'Vina Trophy' },
          { cat: 'Food & Drinks', name: 'Lunch', unit: 'person', price: 85000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
          { cat: 'Operations', name: 'Medical team', unit: 'day', price: 2500000, mode: 'FIXED', qty: 1 },
        ],
        agenda: [['07:00', '07:30', 'Team check-in'], ['07:30', '12:00', 'Group matches'], ['13:30', '16:00', 'Semi-finals and final'], ['16:00', '17:00', 'Awards']] },
      { title: 'Sunday Kick-off', description: 'Sunday morning 7-a-side for families and friends.', location: 'Rach Mieu Pitch', participants: 20, frequency: 'WEEKLY', rule: weekly([7]), from: '02-01', to: '11-30', start: '07:00', end: '09:00',
        items: [
          { cat: 'Venue', name: 'Pitch rental', unit: 'session', price: 800000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Water', unit: 'person', price: 10000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Monthly Fitness Session', description: 'First Saturday strength and conditioning with a trainer.', location: 'Netcompany Gym, Floor 2', participants: 15, frequency: 'MONTHLY', rule: nth(1, 6), from: '02-01', to: '12-31', start: '08:00', end: '09:30',
        items: [{ cat: 'Operations', name: 'Trainer fee', unit: 'session', price: 1200000, mode: 'FIXED', qty: 1 }] },
      { title: 'Football Night Screening', description: 'Big screen night for the summer tournament final.', location: 'Netcompany Lounge, Floor 4', participants: 60, frequency: 'ONCE', from: '06-20', start: '20:00', end: '23:30',
        items: [
          { cat: 'Equipment', name: 'Projector and screen', unit: 'night', price: 3000000, mode: 'FIXED', qty: 1, vendor: 'Lumen Stage & Sound' },
          { cat: 'Food & Drinks', name: 'Snacks and drinks', unit: 'person', price: 70000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
    ],
    annual: [
      { name: 'Match balls', unit: 'piece', price: 650000, qty: 10, month: 2 },
      { name: 'Goalkeeper gloves', unit: 'pair', price: 800000, qty: 4, month: 5 },
    ],
    december: [
      { title: 'Year-end Futsal League', description: 'Tuesday and Thursday league nights through December.', location: 'Thong Nhat Futsal Pitch', participants: 24, frequency: 'WEEKLY', rule: weekly([2, 4]), from: '12-01', to: '12-24', start: '18:30', end: '21:00',
        items: [
          { cat: 'Venue', name: 'Pitch rental', unit: 'session', price: 1100000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Drinks', unit: 'person', price: 15000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'League Final & Awards Night', description: 'Final match followed by the season awards dinner.', location: 'Thong Nhat Stadium', participants: 60, frequency: 'ONCE', from: '12-27', start: '16:00', end: '21:00',
        items: [
          { cat: 'Venue', name: 'Stadium rental', unit: 'evening', price: 8000000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Awards dinner', unit: 'person', price: 250000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
          { cat: 'Prizes', name: 'Season awards', unit: 'set', price: 5000000, mode: 'FIXED', qty: 1, vendor: 'Vina Trophy' },
        ] },
    ],
  },
  'Music Club': {
    code: 'MUS',
    events: [
      { title: 'Weekly Band Rehearsal', description: 'Friday rehearsal for the house band and new members.', location: 'Melody Studio, District 3', participants: 12, frequency: 'WEEKLY', rule: weekly([5]), from: '02-01', to: '12-31', start: '18:00', end: '20:30',
        items: [
          { cat: 'Venue', name: 'Studio rental', unit: 'session', price: 700000, mode: 'FIXED', qty: 1 },
          { cat: 'Equipment', name: 'Instrument maintenance', unit: 'session', price: 200000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Snacks', unit: 'person', price: 25000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Open Mic Night', description: 'Last Thursday of the month, everyone can perform.', location: 'Netcompany Lounge, Floor 4', participants: 40, frequency: 'MONTHLY', rule: nth(-1, 4), from: '03-01', to: '11-30', start: '19:00', end: '21:30',
        items: [
          { cat: 'Equipment', name: 'Sound system rental', unit: 'night', price: 2500000, mode: 'FIXED', qty: 1, vendor: 'Lumen Stage & Sound' },
          { cat: 'Food & Drinks', name: 'Drinks', unit: 'person', price: 30000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Year-end Concert', description: 'The big concert of the year for every employee.', location: 'Hoa Binh Theater, Hall B', participants: 150, frequency: 'ONCE', from: '12-19', start: '17:00', end: '21:00',
        items: [
          { cat: 'Venue', name: 'Hall rental', unit: 'evening', price: 18000000, mode: 'FIXED', qty: 1 },
          { cat: 'Equipment', name: 'Stage and lighting', unit: 'set', price: 12000000, mode: 'FIXED', qty: 1, vendor: 'Lumen Stage & Sound' },
          { cat: 'Decoration', name: 'Flowers and decor', unit: 'set', price: 3000000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Tea break', unit: 'person', price: 40000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
        ],
        agenda: [['17:00', '18:00', 'Sound check'], ['18:30', '19:45', 'Part 1: band'], ['20:00', '21:00', 'Part 2: guest singers']] },
      { title: 'Guitar for Beginners', description: 'Tuesday guitar class, instruments provided.', location: 'Melody Studio, District 3', participants: 10, frequency: 'WEEKLY', rule: weekly([2]), from: '03-01', to: '11-30', start: '18:00', end: '19:30',
        items: [
          { cat: 'Operations', name: 'Teacher fee', unit: 'session', price: 600000, mode: 'FIXED', qty: 1 },
          { cat: 'Venue', name: 'Room rental', unit: 'session', price: 300000, mode: 'FIXED', qty: 1 },
        ] },
      { title: 'Karaoke Night', description: 'Second Friday karaoke with the whole office.', location: 'ICOOL Karaoke, Nguyen Du', participants: 25, frequency: 'MONTHLY', rule: nth(2, 5), from: '02-01', to: '12-31', start: '19:00', end: '22:00',
        items: [
          { cat: 'Venue', name: 'Karaoke room', unit: 'night', price: 1800000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Fruit and drinks', unit: 'person', price: 50000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Spring Music Festival', description: 'Outdoor afternoon festival with three bands.', location: 'Saigon Outcast', participants: 120, frequency: 'ONCE', from: '04-18', start: '14:00', end: '20:00',
        items: [
          { cat: 'Venue', name: 'Venue rental', unit: 'day', price: 12000000, mode: 'FIXED', qty: 1 },
          { cat: 'Equipment', name: 'Sound and stage', unit: 'set', price: 8000000, mode: 'FIXED', qty: 1, vendor: 'Lumen Stage & Sound' },
          { cat: 'Food & Drinks', name: 'Food stalls', unit: 'person', price: 80000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
        ] },
    ],
    annual: [
      { name: 'Guitar strings and drum heads', unit: 'set', price: 1500000, qty: 4, month: 2 },
      { name: 'Wireless microphones', unit: 'piece', price: 3500000, qty: 2, month: 6 },
    ],
    december: [
      { title: 'Christmas Carol Rehearsals', description: 'Monday and Wednesday rehearsals for the Christmas carols.', location: 'Melody Studio, District 3', participants: 20, frequency: 'WEEKLY', rule: weekly([1, 3]), from: '12-01', to: '12-23', start: '18:00', end: '20:00',
        items: [
          { cat: 'Venue', name: 'Studio rental', unit: 'session', price: 800000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Snacks', unit: 'person', price: 25000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
    ],
  },
  'Photography Club': {
    code: 'PHO',
    events: [
      { title: 'Monthly Photo Walk', description: 'First Sunday sunrise walk around the city.', location: 'Meeting point: Ben Thanh Market', participants: 18, frequency: 'MONTHLY', rule: nth(1, 7), from: '01-01', to: '12-31', start: '06:00', end: '10:00',
        items: [
          { cat: 'Transport', name: 'Minibus', unit: 'trip', price: 1500000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Breakfast', unit: 'person', price: 50000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Lightroom Workshop', description: 'Second Wednesday editing workshop.', location: 'Meeting Room Saigon, Floor 6', participants: 20, frequency: 'MONTHLY', rule: nth(2, 3), from: '03-01', to: '10-31', start: '18:30', end: '20:30',
        items: [
          { cat: 'Operations', name: 'Trainer fee', unit: 'session', price: 2000000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Tea break', unit: 'person', price: 30000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Annual Photo Exhibition', description: 'The best photos of the year, open to every employee.', location: 'The Factory Contemporary Arts Centre', participants: 200, frequency: 'ONCE', from: '12-05', start: '09:00', end: '18:00',
        items: [
          { cat: 'Venue', name: 'Gallery rental', unit: 'day', price: 10000000, mode: 'FIXED', qty: 1 },
          { cat: 'Printing', name: 'Printing and framing', unit: 'set', price: 9000000, mode: 'FIXED', qty: 1, vendor: 'PrintLab District 3' },
          { cat: 'Food & Drinks', name: 'Opening reception', unit: 'person', price: 60000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
        ],
        agenda: [['09:00', '09:30', 'Opening speech'], ['09:30', '17:00', 'Exhibition open'], ['17:00', '18:00', 'Audience award']] },
      { title: 'Weekly Photo Critique', description: 'Thursday lunch: share and critique the photos of the week.', location: 'Meeting Room Saigon, Floor 6', participants: 12, frequency: 'WEEKLY', rule: weekly([4]), from: '04-01', to: '12-31', start: '12:00', end: '13:00',
        items: [{ cat: 'Food & Drinks', name: 'Lunch boxes', unit: 'person', price: 55000, mode: 'PER_PARTICIPANT', qty: 1 }] },
      { title: 'Portrait Studio Day', description: 'Third Saturday studio session with lights and models.', location: 'Chill Studio, Binh Thanh', participants: 14, frequency: 'MONTHLY', rule: nth(3, 6), from: '02-01', to: '11-30', start: '09:00', end: '12:00',
        items: [
          { cat: 'Venue', name: 'Studio rental', unit: 'session', price: 1500000, mode: 'FIXED', qty: 1 },
          { cat: 'Operations', name: 'Model fee', unit: 'session', price: 1000000, mode: 'FIXED', qty: 1 },
        ] },
      { title: 'Photo Contest Awards', description: 'Awards night of the company photo contest.', location: 'Netcompany Lounge, Floor 4', participants: 70, frequency: 'ONCE', from: '08-22', start: '17:30', end: '20:00',
        items: [
          { cat: 'Prizes', name: 'Contest prizes', unit: 'set', price: 7000000, mode: 'FIXED', qty: 1 },
          { cat: 'Printing', name: 'Winner prints', unit: 'set', price: 2500000, mode: 'FIXED', qty: 1, vendor: 'PrintLab District 3' },
          { cat: 'Food & Drinks', name: 'Finger food', unit: 'person', price: 70000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
        ] },
    ],
    annual: [
      { name: 'Studio lights kit', unit: 'set', price: 6500000, qty: 1, month: 3 },
      { name: 'Memory cards', unit: 'piece', price: 450000, qty: 10, month: 4 },
    ],
    december: [
      { title: 'December Street Photo Sprint', description: 'Saturday photo sprints for the year-end album.', location: 'District 1 walking streets', participants: 15, frequency: 'WEEKLY', rule: weekly([6]), from: '12-05', to: '12-26', start: '15:00', end: '18:00',
        items: [
          { cat: 'Food & Drinks', name: 'Coffee break', unit: 'person', price: 45000, mode: 'PER_PARTICIPANT', qty: 1 },
          { cat: 'Printing', name: 'Album prints', unit: 'session', price: 800000, mode: 'FIXED', qty: 1, vendor: 'PrintLab District 3' },
        ] },
    ],
  },
  'Gaming Club': {
    code: 'GAM',
    events: [
      { title: 'Friday Game Night', description: 'Open play night: console tournaments and board games.', location: 'Netcompany Lounge, Floor 4', participants: 25, frequency: 'WEEKLY', rule: weekly([5]), from: '03-01', to: '12-31', start: '19:00', end: '21:30',
        items: [
          { cat: 'Food & Drinks', name: 'Snacks and drinks', unit: 'person', price: 30000, mode: 'PER_PARTICIPANT', qty: 1 },
          { cat: 'Equipment', name: 'Controller and cable wear', unit: 'set', price: 150000, mode: 'FIXED', qty: 1 },
        ] },
      { title: 'Monthly Strategy Workshop', description: 'Second Saturday coaching for new members.', location: 'Meeting Room Saigon, Floor 6', participants: 15, frequency: 'MONTHLY', rule: nth(2, 6), from: '02-01', to: '12-31', start: '09:00', end: '11:30',
        items: [
          { cat: 'Venue', name: 'Room setup', unit: 'session', price: 400000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Tea break', unit: 'person', price: 40000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Esports Championship', description: 'One-day inter-department esports championship.', location: 'Apex Lounge, 88 Ham Nghi', participants: 80, frequency: 'ONCE', from: '10-11', start: '08:00', end: '17:00',
        items: [
          { cat: 'Venue', name: 'Venue rental', unit: 'day', price: 12000000, mode: 'FIXED', qty: 1 },
          { cat: 'Prizes', name: 'Prizes and trophies', unit: 'set', price: 5000000, mode: 'FIXED', qty: 1, vendor: 'Vina Trophy' },
          { cat: 'Food & Drinks', name: 'Lunch', unit: 'person', price: 80000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
          { cat: 'Equipment', name: 'Streaming setup', unit: 'day', price: 4000000, mode: 'FIXED', qty: 1, vendor: 'Lumen Stage & Sound' },
        ],
        agenda: [['08:00', '08:30', 'Check-in'], ['08:30', '12:00', 'Qualifiers'], ['13:00', '16:00', 'Playoffs'], ['16:00', '17:00', 'Grand final']] },
      { title: 'Lunch Break Mobile Games', description: 'Tuesday lunch mobile tournaments.', location: 'Netcompany Lounge, Floor 4', participants: 20, frequency: 'WEEKLY', rule: weekly([2]), from: '03-01', to: '12-31', start: '12:00', end: '13:00',
        items: [{ cat: 'Food & Drinks', name: 'Lunch', unit: 'person', price: 50000, mode: 'PER_PARTICIPANT', qty: 1 }] },
      { title: 'Board Game Sunday', description: 'Last Sunday: board games cafe afternoon.', location: 'Boardgame Station, District 3', participants: 16, frequency: 'MONTHLY', rule: nth(-1, 7), from: '01-01', to: '12-31', start: '14:00', end: '18:00',
        items: [
          { cat: 'Venue', name: 'Cafe table fee', unit: 'person', price: 60000, mode: 'PER_PARTICIPANT', qty: 1 },
          { cat: 'Food & Drinks', name: 'Drinks', unit: 'person', price: 40000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Summer Game Jam', description: 'Weekend game jam: teams build a game from scratch.', location: 'Netcompany Office, Floor 6', participants: 40, frequency: 'ONCE', from: '07-18', start: '09:00', end: '21:00',
        items: [
          { cat: 'Food & Drinks', name: 'Meals', unit: 'person', price: 200000, mode: 'PER_PARTICIPANT', qty: 1, vendor: 'Hoa Sen Catering' },
          { cat: 'Prizes', name: 'Jam prizes', unit: 'set', price: 6000000, mode: 'FIXED', qty: 1 },
        ] },
    ],
    annual: [
      { name: 'Gaming headsets', unit: 'piece', price: 1500000, qty: 4, month: 3 },
      { name: 'Board game collection', unit: 'set', price: 2500000, qty: 1, month: 5 },
    ],
    december: [
      { title: 'December Tournament Series', description: 'Wednesday knock-out series in December.', location: 'Netcompany Lounge, Floor 4', participants: 30, frequency: 'WEEKLY', rule: weekly([3]), from: '12-02', to: '12-23', start: '18:30', end: '21:30',
        items: [
          { cat: 'Food & Drinks', name: 'Pizza', unit: 'person', price: 60000, mode: 'PER_PARTICIPANT', qty: 1 },
          { cat: 'Prizes', name: 'Weekly prizes', unit: 'session', price: 1000000, mode: 'FIXED', qty: 1 },
        ] },
    ],
  },
};

/** One ad-hoc event of a club in an operating year. */
type AdhocT = { year: number; club: string; title: string; event: EventT; submitOn: string; outcome: 'APPROVED' | 'REJECTED' | 'CR_THEN_APPROVED' | 'PENDING' };
const ADHOCS: AdhocT[] = [
  { year: CURRENT - 4, club: 'Gaming Club', title: 'Lunar New Year Game Fest', submitOn: `${CURRENT - 4}-01-10`, outcome: 'APPROVED',
    event: { title: 'Lunar New Year Game Fest', description: 'Retro games and lucky money for Tet.', location: 'Netcompany Lounge, Floor 4', participants: 50, frequency: 'ONCE', from: '01-28', start: '15:00', end: '19:00',
      items: [{ cat: 'Food & Drinks', name: 'Tet snacks', unit: 'person', price: 50000, mode: 'PER_PARTICIPANT', qty: 1 }, { cat: 'Prizes', name: 'Lucky money envelopes', unit: 'set', price: 2000000, mode: 'FIXED', qty: 1 }] } },
  { year: CURRENT - 3, club: 'Football Club', title: 'Charity Football Match', submitOn: `${CURRENT - 3}-07-20`, outcome: 'APPROVED',
    event: { title: 'Charity Football Match', description: 'Match with a local school, ticket money donated.', location: 'Thong Nhat Stadium', participants: 40, frequency: 'ONCE', from: '08-19', start: '15:00', end: '18:00',
      items: [{ cat: 'Venue', name: 'Pitch rental', unit: 'afternoon', price: 4000000, mode: 'FIXED', qty: 1 }, { cat: 'Operations', name: 'Gifts for the students', unit: 'set', price: 5000000, mode: 'FIXED', qty: 1 }] } },
  { year: CURRENT - 3, club: 'Music Club', title: 'Acoustic Night for Charity', submitOn: `${CURRENT - 3}-09-01`, outcome: 'REJECTED',
    event: { title: 'Acoustic Night for Charity', description: 'Acoustic night with a paid guest artist.', location: 'Rooftop bar, District 1', participants: 80, frequency: 'ONCE', from: '09-30', start: '19:00', end: '22:00',
      items: [{ cat: 'Venue', name: 'Rooftop rental', unit: 'night', price: 25000000, mode: 'FIXED', qty: 1 }, { cat: 'Operations', name: 'Guest artist fee', unit: 'night', price: 30000000, mode: 'FIXED', qty: 1 }] } },
  { year: CURRENT - 2, club: 'Badminton Club', title: 'Clinic with a Pro Player', submitOn: `${CURRENT - 2}-08-05`, outcome: 'CR_THEN_APPROVED',
    event: { title: 'Clinic with a Pro Player', description: 'Half-day clinic with a national team player.', location: 'Saigon Sports Center', participants: 30, frequency: 'ONCE', from: '09-14', start: '08:00', end: '12:00',
      items: [{ cat: 'Operations', name: 'Pro player fee', unit: 'session', price: 12000000, mode: 'FIXED', qty: 1 }, { cat: 'Venue', name: 'Court rental (6 courts)', unit: 'session', price: 1800000, mode: 'FIXED', qty: 1, vendor: 'Saigon Sports Center' }] } },
  { year: CURRENT - 1, club: 'Photography Club', title: 'Mid-autumn Lantern Photo Night', submitOn: `${CURRENT - 1}-09-01`, outcome: 'APPROVED',
    event: { title: 'Mid-autumn Lantern Photo Night', description: 'Night shoot at the lantern street.', location: 'Luong Nhu Hoc Lantern Street', participants: 20, frequency: 'ONCE', from: '10-04', start: '18:30', end: '21:30',
      items: [{ cat: 'Food & Drinks', name: 'Mooncakes and tea', unit: 'person', price: 60000, mode: 'PER_PARTICIPANT', qty: 1 }, { cat: 'Equipment', name: 'Tripod rental', unit: 'piece', price: 100000, mode: 'FIXED', qty: 10 }] } },
  { year: CURRENT - 1, club: 'Gaming Club', title: 'Year-end LAN Party', submitOn: `${CURRENT - 1}-11-10`, outcome: 'APPROVED',
    event: { title: 'Year-end LAN Party', description: 'Overnight LAN party to close the year.', location: 'Apex Lounge, 88 Ham Nghi', participants: 40, frequency: 'ONCE', from: '12-20', start: '18:00', end: '23:30',
      items: [{ cat: 'Venue', name: 'Lounge rental', unit: 'night', price: 6000000, mode: 'FIXED', qty: 1 }, { cat: 'Food & Drinks', name: 'Dinner', unit: 'person', price: 120000, mode: 'PER_PARTICIPANT', qty: 1 }] } },
  { year: CURRENT, club: 'Football Club', title: 'Team Building Trip', submitOn: `${CURRENT}-06-10`, outcome: 'APPROVED',
    event: { title: 'Team Building Trip', description: 'Weekend beach football and team games.', location: 'Mui Ne', participants: 25, frequency: 'ONCE', from: '07-25', start: '06:00', end: '20:00',
      items: [{ cat: 'Transport', name: 'Coach bus', unit: 'trip', price: 8000000, mode: 'FIXED', qty: 1 }, { cat: 'Food & Drinks', name: 'Meals', unit: 'person', price: 300000, mode: 'PER_PARTICIPANT', qty: 1 }] } },
  { year: CURRENT, club: 'Gaming Club', title: 'Year-end LAN Marathon', submitOn: `${CURRENT}-11-12`, outcome: 'APPROVED',
    event: { title: 'Year-end LAN Marathon', description: '12-hour LAN marathon with live streaming.', location: 'Apex Lounge, 88 Ham Nghi', participants: 45, frequency: 'ONCE', from: '12-20', start: '10:00', end: '22:00',
      items: [{ cat: 'Venue', name: 'Lounge rental', unit: 'day', price: 9000000, mode: 'FIXED', qty: 1 }, { cat: 'Food & Drinks', name: 'Meals', unit: 'person', price: 150000, mode: 'PER_PARTICIPANT', qty: 1 }, { cat: 'Equipment', name: 'Streaming setup', unit: 'day', price: 4000000, mode: 'FIXED', qty: 1, vendor: 'Lumen Stage & Sound' }] } },
  { year: CURRENT, club: 'Music Club', title: 'Christmas Eve Busking', submitOn: `${CURRENT}-11-27`, outcome: 'PENDING',
    event: { title: 'Christmas Eve Busking', description: 'Carols at the office lobby on Christmas Eve.', location: 'Netcompany Lobby', participants: 30, frequency: 'ONCE', from: '12-24', start: '16:00', end: '18:30',
      items: [{ cat: 'Equipment', name: 'Portable sound system', unit: 'set', price: 2000000, mode: 'FIXED', qty: 1, vendor: 'Lumen Stage & Sound' }, { cat: 'Decoration', name: 'Christmas decor', unit: 'set', price: 1500000, mode: 'FIXED', qty: 1 }] } },
];

// ─── run ─────────────────────────────────────────────────────────────────────

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const ds = app.get(DataSource);
  const planData = new PlanDataService(ds.getRepository(BudgetPlan));
  const q = (sql: string, params: unknown[] = []) => ds.query(sql, params);
  const one = async (sql: string, params: unknown[] = []) => (await q(sql, params))[0];

  /** bulk insert, returns ids in order */
  async function insertMany(table: string, rows: Array<Record<string, unknown>>): Promise<string[]> {
    if (!rows.length) return [];
    const cols = Object.keys(rows[0]);
    const ids: string[] = [];
    const chunk = Math.max(1, Math.floor(60000 / cols.length));
    for (let i = 0; i < rows.length; i += chunk) {
      const part = rows.slice(i, i + chunk);
      const params: unknown[] = [];
      const values = part.map((r) => `(${cols.map((c) => { params.push(r[c]); return `$${params.length}`; }).join(',')})`);
      const res = await q(`INSERT INTO ${table} (${cols.map((c) => `"${c}"`).join(',')}) VALUES ${values.join(',')} RETURNING id`, params);
      ids.push(...res.map((x: { id: string }) => x.id));
    }
    return ids;
  }
  const insert = async (table: string, row: Record<string, unknown>) => (await insertMany(table, [row]))[0];

  // ── wipe ──
  console.log('Wiping planning / review / operation / expense data…');
  await q(`TRUNCATE notification, report_snapshot, budget_ledger_record, expense_history, expense_invoice_item, expense_invoice,
    cancellation_request, thread_comment, thread, task, milestone,
    review_comment, review_item, review_submission, item_selection, item, annual_purchase_item, event_vendor,
    assignment, agenda_item, occurrence, item_category, event, adhoc_request, budget_plan, fiscal_year CASCADE`);

  // ── people ──
  const chairman = await one(`SELECT id FROM "user" WHERE role_name = 'CHAIRMAN' AND is_active ORDER BY created_at LIMIT 1`);
  const fc = await one(`SELECT id FROM "user" WHERE role_name = 'FINANCIAL_CONTROLLER' AND is_active ORDER BY created_at LIMIT 1`);
  if (!chairman || !fc) throw new Error('Need an active CHAIRMAN and FINANCIAL_CONTROLLER');
  const clubRows: Array<{ id: string; name: string }> = await q(`SELECT id, name FROM club WHERE status = 'ACTIVE' ORDER BY name`);
  type ClubCtx = { id: string; name: string; code: string; events: EventT[]; annual: AnnualT[]; december: EventT[]; owner: string; members: string[] };
  const clubs: ClubCtx[] = [];
  for (const c of clubRows) {
    const tpl = CLUBS[c.name];
    if (!tpl) { console.warn(`No template for ${c.name}: skipped`); continue; }
    const members: Array<{ id: string; role_name: string }> = await q(
      `SELECT id, role_name FROM "user" WHERE club_id = $1 AND is_active ORDER BY (role_name = 'CLUB_OWNER') DESC, email`, [c.id]);
    const owner = members.find((m) => m.role_name === 'CLUB_OWNER');
    if (!owner) { console.warn(`${c.name} has no owner: skipped`); continue; }
    clubs.push({ ...c, ...tpl, owner: owner.id, members: members.map((m) => m.id) });
  }
  const clubIndex = (name: string) => clubs.findIndex((c) => c.name === name);

  // ── vendors (kept; add the demo ones if missing) ──
  const vendorId = new Map<string, string>();
  for (const v of VENDORS) {
    const found = await one(`SELECT id FROM vendor WHERE name = $1 AND deleted_at IS NULL`, [v.name]);
    vendorId.set(v.name, found?.id ?? (await insert('vendor', { name: v.name, contact_name: v.contact, phone: v.phone, email: v.email, created_by: chairman.id })));
  }

  // ── fiscal years ──
  const fyId = new Map<number, string>();
  for (const [i, y] of [...YEARS, PLANNING].entries()) {
    const status = y < CURRENT ? 'CLOSED' : y === CURRENT ? 'OPERATING' : 'PLANNING';
    fyId.set(y, await insert('fiscal_year', {
      year: y, status, target_budget_pool: 1600000000 + i * 200000000,
      planning_open_date: `${y - 1}-10-01`, planning_deadline_date: `${y - 1}-12-15`,
      published_at: at(`${y - 1}-10-01`, '08:30'), published_by: chairman.id,
      created_at: at(`${y - 1}-01-01`, '00:00'),
    }));
  }

  // ── content helpers ──
  const factor = (y: number) => 1 + 0.06 * (y - (CURRENT - 4));
  type Built = { eventIds: string[]; itemIds: Map<string, { id: string; perSession: number; name: string; cat: string; eventId: string }[]>; once: Map<string, string> };

  /** events (+ sessions, categories, items, selections, agenda, contributors, vendors) of a plan or an ad-hoc request */
  async function buildEvents(owner: { budget_plan_id?: string; adhoc_request_id?: string }, club: (typeof clubs)[number], year: number, events: EventT[], createdOn: string): Promise<Built> {
    const built: Built = { eventIds: [], itemIds: new Map(), once: new Map() };
    for (const e of events) {
      const dates = datesOf(e, year);
      const participants = Math.round(e.participants * (0.9 + rnd() * 0.25));
      const eventId = await insert('event', {
        budget_plan_id: owner.budget_plan_id ?? null, adhoc_request_id: owner.adhoc_request_id ?? null,
        title: e.title, description: e.description, location: e.location, expected_participants: participants,
        frequency: e.frequency, recurrence_rule: e.rule ? JSON.stringify(e.rule) : null,
        start_date: dates[0], end_date: dates[dates.length - 1], start_time: e.start, end_time: e.end,
        approval_state: 'DRAFT', created_by: club.owner, created_at: at(createdOn, '10:00'), updated_at: at(createdOn, '10:00'),
      });
      built.eventIds.push(eventId);
      if (e.frequency === 'ONCE') built.once.set(e.title, eventId);
      const occIds = await insertMany('occurrence', dates.map((d) => ({
        event_id: eventId, occurrence_date: d, start_time: e.start, end_time: e.end,
        source: e.frequency === 'ONCE' ? 'MANUAL' : 'RULE', status: 'PLANNED', created_at: at(createdOn, '10:00'),
      })));
      const cats = [...new Set(e.items.map((i) => i.cat))];
      const catIds = await insertMany('item_category', cats.map((name, sort) => ({ event_id: eventId, name, sort_order: sort + 1, created_at: at(createdOn, '10:00') })));
      const items = e.items.map((it, n) => {
        const price = round1000(it.price * factor(year));
        return {
          row: {
            event_id: eventId, category_id: catIds[cats.indexOf(it.cat)], vendor_id: it.vendor ? vendorId.get(it.vendor) : null,
            code: `${club.code}-${pad(built.eventIds.length)}${pad(n + 1)}`, name: it.name, unit: it.unit, unit_price: price,
            quantity_mode: it.mode, quantity: it.qty, approval_state: 'DRAFT', created_at: at(createdOn, '10:05'),
          },
          perSession: price * (it.mode === 'PER_PARTICIPANT' ? it.qty * participants : it.qty),
          it,
        };
      });
      const itemIds = await insertMany('item', items.map((x) => x.row));
      built.itemIds.set(eventId, itemIds.map((id, n) => ({ id, perSession: items[n].perSession, name: items[n].it.name, cat: items[n].it.cat, eventId })));
      await insertMany('item_selection', itemIds.flatMap((itemId) => occIds.map((occurrence_id) => ({ item_id: itemId, occurrence_id }))));
      if (e.agenda) {
        await insertMany('agenda_item', e.agenda.map(([s, en, title], sort) => ({ event_id: eventId, sort_order: sort, start_time: s, end_time: en, title })));
      }
      await insertMany('assignment', club.members.slice(0, 2).map((user_id, n) => ({ event_id: eventId, user_id, responsibility: n === 0 ? 'Lead coordinator' : 'Logistics and budget' })));
      const vendors = [...new Set(e.items.map((i) => i.vendor).filter(Boolean))] as string[];
      if (vendors.length) await insertMany('event_vendor', vendors.map((v) => ({ event_id: eventId, vendor_id: vendorId.get(v) })));
    }
    return built;
  }

  // ── review helpers ──
  type Round = { id: string; snap: PlanSnapshot; total: number };
  async function submit(kind: 'plan' | 'adhoc', ownerId: string, seq: number, type: 'ORIGIN' | 'RESUBMIT' | 'ADDITION', base: Round | null, by: string, when: string): Promise<Round> {
    const content = kind === 'plan' ? await planData.load(ownerId) : await planData.loadAdhoc(ownerId);
    const snap = planData.snapshot(content);
    const total = snap.totals.grandTotal;
    const id = await insert('review_submission', {
      budget_plan_id: kind === 'plan' ? ownerId : null, adhoc_request_id: kind === 'adhoc' ? ownerId : null,
      sequence_no: seq, submit_type: type, status: 'PENDING', base_submission_id: base?.id ?? null,
      snapshot: JSON.stringify(snap), snapshot_total: total, delta_total: base ? total - base.total : null,
      submitted_by: by, submitted_at: when, created_at: when, updated_at: when,
    });
    if (base) {
      // same as ReviewSubmissionService.carryOver
      const baseItems: Array<ReviewItemLike & { decided_by: string; decided_at: string }> = await q(
        `SELECT id, target_type AS "targetType", target_id AS "targetId", field_name AS "fieldName", decision,
                carried_from_id AS "carriedFromId", decided_by, decided_at FROM review_item WHERE submission_id = $1`, [base.id]);
      const carried = carriableApprovals(snap, base.snap, baseItems) as typeof baseItems;
      await insertMany('review_item', carried.map((i) => ({
        submission_id: id, target_type: i.targetType, target_id: i.targetId, field_name: null, decision: 'APPROVED',
        carried_from_id: i.id, decided_by: i.decided_by, decided_at: i.decided_at, created_at: when,
      })));
      if (type === 'RESUBMIT') {
        await q(`UPDATE review_item SET resolved_in_submission_id = $1 WHERE submission_id = $2 AND decision = 'CHANGE_REQUESTED' AND resolved_in_submission_id IS NULL`, [id, base.id]);
      }
    }
    return { id, snap, total };
  }

  /** Decide the targets not decided yet: change requests on `requests`, the rest approved (or only `approveOnly` of them). */
  async function decide(r: Round, when: string, requests: Array<{ targetId: string; field: string; comment: string; targetType?: string }> = [], approveLimit?: number) {
    const done = new Set((await q(`SELECT target_type || ':' || target_id AS k FROM review_item WHERE submission_id = $1 AND field_name IS NULL`, [r.id])).map((x: { k: string }) => x.k));
    const asked = new Set(requests.map((x) => x.targetId));
    let targets = listTargets(r.snap).filter((t) => !done.has(`${t.targetType}:${t.targetId}`) && !asked.has(t.targetId));
    if (approveLimit !== undefined) targets = targets.slice(0, approveLimit);
    await insertMany('review_item', [
      ...targets.map((t) => ({ submission_id: r.id, target_type: t.targetType, target_id: t.targetId, field_name: null, decision: 'APPROVED', comment: null, decided_by: chairman.id, decided_at: when, created_at: when })),
      ...requests.map((x) => ({ submission_id: r.id, target_type: x.targetType ?? 'ITEM', target_id: x.targetId, field_name: x.field, decision: 'CHANGE_REQUESTED', comment: x.comment, decided_by: chairman.id, decided_at: when, created_at: when })),
    ]);
  }
  async function close(r: Round, status: 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED' | 'IN_REVIEW', when: string, note: string | null = null) {
    await q(`UPDATE review_submission SET status = $2, reviewed_by = $3, reviewed_at = $4, decision_note = $5, updated_at = $6 WHERE id = $1`,
      [r.id, status, chairman.id, status === 'IN_REVIEW' ? null : when, note, when]);
  }
  async function comment(submissionId: string, targetId: string, author: string, body: string, when: string, replyTo: string | null = null) {
    const item = await one(`SELECT id FROM review_item WHERE submission_id = $1 AND target_id = $2 AND decision = 'CHANGE_REQUESTED' LIMIT 1`, [submissionId, targetId]);
    return insert('review_comment', { submission_id: submissionId, review_item_id: item?.id ?? null, reply_to_id: replyTo, author_id: author, body, created_at: when, updated_at: when });
  }
  async function approveContent(eventIds: string[], planId?: string) {
    if (eventIds.length) {
      await q(`UPDATE event SET approval_state = 'APPROVED' WHERE id = ANY($1)`, [eventIds]);
      await q(`UPDATE item SET approval_state = 'APPROVED' WHERE event_id = ANY($1)`, [eventIds]);
    }
    if (planId) await q(`UPDATE annual_purchase_item SET approval_state = 'APPROVED' WHERE budget_plan_id = $1`, [planId]);
  }

  /** the most expensive fixed item of the plan's one-day event: the usual target of a change request */
  const bigItem = (b: Built) => [...b.itemIds.values()].flat().filter((i) => b.once.size === 0 || [...b.once.values()].includes(i.eventId)).sort((a, z) => z.perSession - a.perSession)[0];

  const CR_TEXT = [
    ['Please get a second quote, this is above last year\'s price.', 'We asked two more suppliers, the new price is about 10% lower.', 'OK, thanks. Approved once you resubmit.'],
    ['The cost looks high for the number of participants. Can you negotiate?', 'The venue agreed to a discount, updated in the plan.', 'Good, please resubmit.'],
    ['Is this really needed every year? Please lower it.', 'We will reuse part of last year\'s set, price lowered.', 'Fine for me.'],
  ];

  // ── a plan, round by round ──
  type PlanResult = { planId: string; built: Built; approved: boolean; rejected: boolean };
  async function planYear(club: (typeof clubs)[number], ci: number, year: number): Promise<PlanResult> {
    const code = `BP-${year}-${club.code}`;
    const fy = fyId.get(year)!;
    const created = `${year - 1}-09-${pad(20 + ci)}`;
    const planId = await insert('budget_plan', { code, club_id: club.id, fiscal_year_id: fy, status: 'DRAFT', created_at: at(`${year - 1}-01-01`, '00:10'), updated_at: at(created) });
    const events = [...club.events, ...(year === CURRENT && club.code !== 'BAD' ? club.december : [])];
    const built = await buildEvents({ budget_plan_id: planId }, club, year, events, created);
    await insertMany('annual_purchase_item', club.annual.map((a) => ({
      budget_plan_id: planId, vendor_id: a.vendor ? vendorId.get(a.vendor) : null, code: `${club.code}-AP`, name: a.name, unit: a.unit,
      unit_price: round1000(a.price * factor(year)), quantity: a.qty, expected_month: a.month, approval_state: 'DRAFT', created_at: at(created, '11:00'),
    })));

    const sub1 = `${year - 1}-10-${pad(6 + ci * 3)}`;
    const rev1 = addDays(sub1, 4);
    const setPlan = (fields: Record<string, unknown>) =>
      q(`UPDATE budget_plan SET ${Object.keys(fields).map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1`, [planId, ...Object.values(fields)]);

    // FY<planning>: mixed states, as the clubs are mid-way
    if (year === PLANNING) {
      const state = ['APPROVED', 'IN_REVIEW', 'CHANGES_REQUESTED', 'PENDING', 'CR_THEN_APPROVED'][ci % 5];
      const day = { APPROVED: `${CURRENT}-10-08`, IN_REVIEW: `${CURRENT}-11-20`, CHANGES_REQUESTED: `${CURRENT}-10-20`, PENDING: `${CURRENT}-11-28`, CR_THEN_APPROVED: `${CURRENT}-10-10` }[state]!;
      const r1 = await submit('plan', planId, 1, 'ORIGIN', null, club.owner, at(day, '10:15'));
      if (state === 'PENDING') {
        await setPlan({ status: 'SUBMITTED', latest_submission_id: r1.id });
      } else if (state === 'IN_REVIEW') {
        await decide(r1, at(addDays(day, 3), '14:00'), [], 3);
        await close(r1, 'IN_REVIEW', at(addDays(day, 3), '14:00'));
        await setPlan({ status: 'SUBMITTED', latest_submission_id: r1.id });
      } else if (state === 'APPROVED') {
        await decide(r1, at(addDays(day, 5), '15:00'));
        await close(r1, 'APPROVED', at(addDays(day, 5), '15:05'));
        await approveContent(built.eventIds, planId);
        await setPlan({ status: 'APPROVED', latest_submission_id: r1.id, approved_submission_id: r1.id, approved_total: r1.total });
      } else {
        const big = bigItem(built);
        const t = CR_TEXT[ci % 3];
        const when = at(addDays(day, 4), '16:00');
        await decide(r1, when, [{ targetId: big.id, field: 'unitPrice', comment: t[0] }]);
        await close(r1, 'CHANGES_REQUESTED', when);
        const c1 = await comment(r1.id, big.id, club.owner, t[1], at(addDays(day, 5), '09:20'));
        await comment(r1.id, big.id, chairman.id, t[2], at(addDays(day, 5), '11:00'), c1);
        if (state === 'CHANGES_REQUESTED') {
          await setPlan({ status: 'CHANGES_REQUESTED', latest_submission_id: r1.id });
        } else {
          await q(`UPDATE item SET unit_price = round(unit_price * 0.9 / 1000) * 1000 WHERE id = $1`, [big.id]);
          const r2 = await submit('plan', planId, 2, 'RESUBMIT', r1, club.owner, at(addDays(day, 7), '10:00'));
          await decide(r2, at(addDays(day, 9), '15:00'));
          await close(r2, 'APPROVED', at(addDays(day, 9), '15:05'));
          await approveContent(built.eventIds, planId);
          await setPlan({ status: 'APPROVED', latest_submission_id: r2.id, approved_submission_id: r2.id, approved_total: r2.total });
        }
      }
      return { planId, built, approved: false, rejected: false };
    }

    // closed / operating years
    const r1 = await submit('plan', planId, 1, 'ORIGIN', null, club.owner, at(sub1, '10:00'));
    if (year === CURRENT - 2 && club.code === 'PHO') {
      await decide(r1, at(rev1, '15:00'));
      await close(r1, 'REJECTED', at(rev1, '15:30'), 'The plan is far above the club\'s share of the pool and arrived without quotes. Not funded this year.');
      await setPlan({ status: 'REJECTED', latest_submission_id: r1.id });
      return { planId, built, approved: false, rejected: true };
    }
    let approved = r1;
    let seq = 1;
    if ((year + ci) % 2 === 0) {
      const big = bigItem(built);
      const t = CR_TEXT[(year + ci) % 3];
      await decide(r1, at(rev1, '15:00'), [{ targetId: big.id, field: 'unitPrice', comment: t[0] }]);
      await close(r1, 'CHANGES_REQUESTED', at(rev1, '15:10'));
      const c1 = await comment(r1.id, big.id, club.owner, t[1], at(addDays(rev1, 1), '09:30'));
      await comment(r1.id, big.id, chairman.id, t[2], at(addDays(rev1, 1), '13:45'), c1);
      await q(`UPDATE item SET unit_price = round(unit_price * 0.9 / 1000) * 1000 WHERE id = $1`, [big.id]);
      approved = await submit('plan', planId, ++seq, 'RESUBMIT', r1, club.owner, at(addDays(rev1, 3), '10:00'));
      await decide(approved, at(addDays(rev1, 5), '14:00'));
      await close(approved, 'APPROVED', at(addDays(rev1, 5), '14:10'));
    } else {
      await decide(r1, at(rev1, '15:00'));
      await close(r1, 'APPROVED', at(rev1, '15:10'));
    }
    await approveContent(built.eventIds, planId);
    let latest = approved.id;
    let approvedTotal = approved.total;

    // adjustments during the year: an extra annual purchase (one refused), or BAD's December events
    const adjust = async (when: string, add: () => Promise<{ ids?: string[]; annualId?: string }>, refuse = false) => {
      const added = await add();
      const r = await submit('plan', planId, ++seq, 'ADDITION', approved, club.owner, at(when, '10:30'));
      latest = r.id;
      if (refuse) {
        await decide(r, at(addDays(when, 3), '16:00'));
        await close(r, 'REJECTED', at(addDays(when, 3), '16:10'), 'Not a priority this year: please plan it in next year\'s budget.');
        if (added.annualId) await q(`DELETE FROM annual_purchase_item WHERE id = $1`, [added.annualId]);
        return;
      }
      await decide(r, at(addDays(when, 3), '16:00'));
      await close(r, 'APPROVED', at(addDays(when, 3), '16:10'));
      await approveContent(added.ids ?? [], planId);
      approved = r;
      approvedTotal = r.total;
    };
    if ((year + ci) % 3 === 0) {
      const refuse = year === CURRENT - 3 && ci === 1;
      await adjust(`${year}-06-${pad(8 + ci)}`, async () => ({
        annualId: await insert('annual_purchase_item', {
          budget_plan_id: planId, code: `${club.code}-AP2`, name: refuse ? 'Club tent and banners' : 'Replacement equipment',
          unit: 'set', unit_price: round1000(3000000 * factor(year)), quantity: 1, expected_month: 8, approval_state: 'DRAFT', created_at: at(`${year}-06-0${ci + 1}`),
        }),
      }), refuse);
    }
    if (year === CURRENT && club.code === 'BAD') {
      await adjust(`${year}-11-10`, async () => {
        const b = await buildEvents({ budget_plan_id: planId }, club, year, club.december, `${year}-11-05`);
        for (const [k, v] of b.itemIds) built.itemIds.set(k, v);
        for (const [k, v] of b.once) built.once.set(k, v);
        built.eventIds.push(...b.eventIds);
        return { ids: b.eventIds };
      });
    }
    await setPlan({ status: year === CURRENT ? 'OPERATING' : 'CLOSED', latest_submission_id: latest, approved_submission_id: approved.id, approved_total: approvedTotal });
    return { planId, built, approved: true, rejected: false };
  }

  // ── go ──
  const results: Array<PlanResult & { club: (typeof clubs)[number]; year: number }> = [];
  for (const year of [...YEARS, PLANNING]) {
    for (const [ci, club] of clubs.entries()) {
      results.push({ ...(await planYear(club, ci, year)), club, year });
    }
    console.log(`FY${year}: ${clubs.length} plans`);
  }

  // ── ad-hoc requests ──
  const adhocEvents: Array<{ eventIds: string[]; approved: boolean; year: number; built: Built; clubId: string; owner: string; planId?: string }> = [];
  const adhocCount = new Map<string, number>();
  for (const a of ADHOCS) {
    const ci = clubIndex(a.club);
    if (ci < 0) continue;
    const club = clubs[ci];
    const n = (adhocCount.get(`${a.year}${club.code}`) ?? 0) + 1;
    adhocCount.set(`${a.year}${club.code}`, n);
    const requestId = await insert('adhoc_request', {
      code: `AH-${a.year}-${club.code}-${pad(n)}`, club_id: club.id, fiscal_year_id: fyId.get(a.year), title: a.title,
      status: 'DRAFT', created_by: club.owner, created_at: at(addDays(a.submitOn, -3)), updated_at: at(a.submitOn),
    });
    const built = await buildEvents({ adhoc_request_id: requestId }, club, a.year, [a.event], addDays(a.submitOn, -3));
    const r1 = await submit('adhoc', requestId, 1, 'ORIGIN', null, club.owner, at(a.submitOn, '11:00'));
    const rev = addDays(a.submitOn, 3);
    let status = 'SUBMITTED';
    let final: Round | null = null;
    if (a.outcome === 'APPROVED') {
      await decide(r1, at(rev, '15:00')); await close(r1, 'APPROVED', at(rev, '15:05')); final = r1; status = 'APPROVED';
    } else if (a.outcome === 'REJECTED') {
      await decide(r1, at(rev, '15:00'));
      await close(r1, 'REJECTED', at(rev, '15:05'), 'The guest artist and the venue cost more than the whole event is worth. Please look for a cheaper format.');
      status = 'REJECTED';
    } else if (a.outcome === 'CR_THEN_APPROVED') {
      const big = bigItem(built);
      await decide(r1, at(rev, '15:00'), [{ targetId: big.id, field: 'unitPrice', comment: 'The fee is high for half a day. Can you negotiate it down?' }]);
      await close(r1, 'CHANGES_REQUESTED', at(rev, '15:05'));
      const c = await comment(r1.id, big.id, club.owner, 'The player agreed to 9 million if we post about the clinic.', at(addDays(rev, 1), '10:00'));
      await comment(r1.id, big.id, chairman.id, 'Deal. Resubmit with the new fee.', at(addDays(rev, 1), '14:00'), c);
      await q(`UPDATE item SET unit_price = 9000000 WHERE id = $1`, [big.id]);
      const r2 = await submit('adhoc', requestId, 2, 'RESUBMIT', r1, club.owner, at(addDays(rev, 2), '09:00'));
      await decide(r2, at(addDays(rev, 3), '11:00')); await close(r2, 'APPROVED', at(addDays(rev, 3), '11:05'));
      final = r2; status = 'APPROVED';
    }
    await q(`UPDATE adhoc_request SET status = $2, latest_submission_id = (SELECT id FROM review_submission WHERE adhoc_request_id = $1 ORDER BY sequence_no DESC LIMIT 1),
             approved_submission_id = $3, approved_total = $4 WHERE id = $1`, [requestId, status, final?.id ?? null, final?.total ?? null]);
    if (final) await approveContent(built.eventIds);
    adhocEvents.push({ eventIds: built.eventIds, approved: Boolean(final), year: a.year, built, clubId: club.id, owner: club.owner });
  }
  console.log(`Ad-hoc requests: ${ADHOCS.length}`);

  // ── sessions: what happened ──
  const CANCEL_NOTES = ['Venue double-booked', 'Heavy rain', 'Office closed for a public holiday', 'Not enough members', 'Coach unavailable'];
  const operated = [
    ...results.filter((r) => r.approved && r.year <= CURRENT).map((r) => ({ eventIds: r.built.eventIds, year: r.year })),
    ...adhocEvents.filter((a) => a.approved).map((a) => ({ eventIds: a.eventIds, year: a.year })),
  ];
  for (const op of operated) {
    const occ: Array<{ id: string; occurrence_date: string; event_id: string }> = await q(
      `SELECT id, to_char(occurrence_date, 'YYYY-MM-DD') AS occurrence_date, event_id FROM occurrence WHERE event_id = ANY($1) ORDER BY occurrence_date`, [op.eventIds]);
    const completed: string[] = [], scheduled: string[] = [];
    const cancelled: Array<[string, string]> = [];
    occ.forEach((o, i) => {
      if (o.occurrence_date >= TODAY) scheduled.push(o.id);
      else if (op.year === CURRENT && o.occurrence_date >= addDays(TODAY, -6) && i % 2 === 0) scheduled.push(o.id); // not updated yet
      else if (i % 11 === 7) cancelled.push([o.id, CANCEL_NOTES[i % CANCEL_NOTES.length]]);
      else completed.push(o.id);
    });
    if (completed.length) await q(`UPDATE occurrence SET status = 'COMPLETED' WHERE id = ANY($1)`, [completed]);
    if (scheduled.length) await q(`UPDATE occurrence SET status = 'SCHEDULED' WHERE id = ANY($1)`, [scheduled]);
    for (const [id, note] of cancelled) await q(`UPDATE occurrence SET status = 'CANCELLED', note = $2 WHERE id = $1`, [id, note]);
  }

  // ── session workspace for December of the operating year ──
  const decOcc: Array<{ id: string; occurrence_date: string; title: string; club_id: string; location: string }> = await q(`
    SELECT o.id, to_char(o.occurrence_date, 'YYYY-MM-DD') AS occurrence_date, e.title, COALESCE(bp.club_id, ar.club_id) AS club_id, e.location
    FROM occurrence o JOIN event e ON e.id = o.event_id
    LEFT JOIN budget_plan bp ON bp.id = e.budget_plan_id LEFT JOIN adhoc_request ar ON ar.id = e.adhoc_request_id
    WHERE o.status = 'SCHEDULED' AND o.occurrence_date >= $1 AND o.occurrence_date < $2
    ORDER BY o.occurrence_date`, [TODAY, `${CURRENT + 1}-01-01`]);
  const perClub = new Map<string, typeof decOcc>();
  for (const o of decOcc) perClub.set(o.club_id, [...(perClub.get(o.club_id) ?? []), o]);
  let tasks = 0;
  for (const club of clubs) {
    const list = (perClub.get(club.id) ?? []).slice(0, 4);
    for (const [n, o] of list.entries()) {
      const prepId = await insert('milestone', { occurrence_id: o.id, title: 'Preparation', deadline_time: '12:00', location: o.location, sort_order: 0, created_by: club.owner });
      const dayId = await insert('milestone', { occurrence_id: o.id, title: 'On the day', deadline_time: '17:00', location: o.location, sort_order: 1, created_by: club.owner });
      const [a, b] = [club.members[0], club.members[1] ?? club.members[0]];
      const rows = [
        { milestone_id: prepId, title: 'Confirm the venue booking', priority: 'HIGH', status: n === 0 ? 'DONE' : 'IN_PROGRESS', ids: [a] },
        { milestone_id: prepId, title: 'Order food and drinks', priority: 'MEDIUM', status: n === 0 ? 'IN_PROGRESS' : 'TODO', ids: [b] },
        { milestone_id: prepId, title: 'Send the invitation to members', priority: 'MEDIUM', status: 'DONE', ids: [a] },
        { milestone_id: dayId, title: 'Set up the registration desk', priority: 'HIGH', status: 'TODO', ids: [a, b] },
        { milestone_id: dayId, title: 'Photos and recap post', priority: 'LOW', status: 'TODO', ids: [b] },
      ];
      for (const [sort, t] of rows.entries()) {
        await q(`INSERT INTO task (milestone_id, occurrence_id, title, priority, status, assignee_ids, sort_order, created_by) VALUES ($1,$2,$3,$4,$5,$6::uuid[],$7,$8)`,
          [t.milestone_id, o.id, t.title, t.priority, t.status, t.ids, sort, club.owner]);
        tasks++;
      }
      if (n < 2) {
        const threadId = await insert('thread', { occurrence_id: o.id, title: n === 0 ? `Logistics for ${o.title}` : 'Who can bring extra equipment?', body: 'Let\'s use this thread to sort out the details.', created_by: club.owner, comment_count: 2, last_activity_at: at(addDays(TODAY, -1), '17:20') });
        const c1 = await insert('thread_comment', { thread_id: threadId, author_id: b, body: 'I can handle the drinks and the speaker.', created_at: at(addDays(TODAY, -2), '10:00') });
        await insert('thread_comment', { thread_id: threadId, parent_id: c1, reply_to_id: c1, author_id: a, body: 'Great, I will confirm the venue tomorrow.', created_at: at(addDays(TODAY, -1), '17:20') });
      }
    }
    // one cancellation request waiting for the Chairman
    const pending = (perClub.get(club.id) ?? [])[5];
    if (pending && club.code === 'FBL') {
      await insert('cancellation_request', { occurrence_id: pending.id, reason: 'The pitch is closed for maintenance that week.', status: 'PENDING', requested_by: club.owner });
    }
  }
  console.log(`Workspace: ${tasks} tasks on December sessions`);

  // ── expenses of operated plans ──
  let invoices = 0;
  for (const r of results.filter((x) => x.approved && x.year <= CURRENT)) {
    const club = r.club;
    const quarters = r.year < CURRENT ? [1, 2, 3, 4] : [1, 2, 3, 4].filter((qq) => `${r.year}-${pad(qq * 3)}-01` <= TODAY);
    let n = 0;
    for (const [eventId, items] of r.built.itemIds) {
      for (const qq of quarters) {
        const from = `${r.year}-${pad(qq * 3 - 2)}-01`;
        const to = qq === 4 ? `${r.year}-12-31` : `${r.year}-${pad(qq * 3 + 1)}-01`;
        const done = Number((await one(`SELECT count(*)::int AS c FROM occurrence WHERE event_id = $1 AND status = 'COMPLETED' AND occurrence_date >= $2 AND occurrence_date < $3`, [eventId, from, to])).c);
        if (!done) continue;
        const lines = items.map((it) => {
          const unit = round1000(it.perSession * (0.88 + rnd() * 0.17));
          return { it, unit, amount: unit * done };
        });
        const total = lines.reduce((s, l) => s + l.amount, 0);
        const invDate = addDays(qq === 4 ? `${r.year}-12-20` : to, qq === 4 ? 0 : -3);
        if (invDate > TODAY) continue;
        n++;
        const isLast = r.year === CURRENT && qq === quarters[quarters.length - 1];
        const status = isLast && club.code === 'BAD' ? 'PENDING_REVIEW' : isLast && club.code === 'MUS' && n % 2 === 0 ? 'REJECTED' : 'APPROVED';
        const inv = await insert('expense_invoice', {
          budget_plan_id: r.planId, club_id: club.id, submitted_by: club.owner, reviewed_by: status === 'PENDING_REVIEW' ? null : fc.id,
          invoice_number: `INV-${club.code}-${r.year}-${String(n).padStart(3, '0')}`, invoice_date: invDate,
          vendor_name: VENDORS[(n + club.code.length) % VENDORS.length].name, description: `Quarter ${qq} costs`, total, status,
          submitted_at: at(addDays(invDate, 1), '10:00'), reviewed_at: status === 'PENDING_REVIEW' ? null : at(addDays(invDate, 3), '15:00'),
          rejection_reason: status === 'REJECTED' ? 'The receipt does not match the invoice total, please upload the right one.' : null,
          created_at: at(invDate, '17:00'), updated_at: at(addDays(invDate, 3), '15:00'),
        });
        await insertMany('expense_invoice_item', lines.map((l) => ({
          expense_invoice_id: inv, item_id: l.it.id, description: l.it.name, category_name: l.it.cat,
          actual_quantity: done, unit: 'session', actual_unit_price: l.unit, actual_amount: l.amount,
        })));
        await insertMany('expense_history', [
          { expense_invoice_id: inv, actor_id: club.owner, event_type: 'CREATED', after_data: JSON.stringify({ status: 'DRAFT' }), created_at: at(invDate, '17:00') },
          { expense_invoice_id: inv, actor_id: club.owner, event_type: 'PENDING_REVIEW', after_data: JSON.stringify({ status: 'PENDING_REVIEW' }), created_at: at(addDays(invDate, 1), '10:00') },
          ...(status === 'PENDING_REVIEW' ? [] : [{ expense_invoice_id: inv, actor_id: fc.id, event_type: status, after_data: JSON.stringify({ status }), created_at: at(addDays(invDate, 3), '15:00') }]),
        ]);
        invoices++;
      }
    }
  }
  console.log(`Expense invoices: ${invoices}`);

  const counts = await q(`SELECT (SELECT count(*) FROM budget_plan) plans, (SELECT count(*) FROM event) events, (SELECT count(*) FROM occurrence) sessions,
    (SELECT count(*) FROM review_submission) rounds, (SELECT count(*) FROM review_comment) comments, (SELECT count(*) FROM adhoc_request) adhocs`);
  console.table(counts);
  await app.close();
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
  process.exit(1);
});
