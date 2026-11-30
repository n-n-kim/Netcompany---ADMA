/**
 * Adds Trekking Club and Board Game Club (never wipes; stops if a club already exists):
 * - 1 owner + 5 contributors each (password 12345678)
 * - an OPERATING plan of the operating year (approved last October) with 3 events;
 *   the weekly Monday event has a session running today (08:00–23:00) for the demo
 * - an empty DRAFT plan for the planning year
 *
 * Run: npx ts-node -r tsconfig-paths/register src/scripts/seed-new-clubs.ts
 */
import 'reflect-metadata';
process.env.DISABLE_JOBS = 'true';
import { NestFactory } from '@nestjs/core';
import { hashSync } from 'bcryptjs';
import { DataSource } from 'typeorm';
import { AppModule } from 'src/modules/app/app.module';
import { BudgetPlan } from 'src/modules/budget-plan/entities/budget-plan.entity';
import { PlanDataService } from 'src/common/access/plan-data.service';
import { listTargets } from 'src/modules/review/services/review-state';

const PASSWORD = '12345678';
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const YEAR = Number(TODAY.slice(0, 4)); // operating year
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isoDow = (d: Date) => d.getDay() || 7;
const at = (date: string, time = '09:00') => `${date}T${time}:00+07:00`;

type Mode = 'FIXED' | 'PER_PARTICIPANT';
type ItemT = { cat: string; name: string; unit: string; price: number; mode: Mode; qty: number };
type EventT = {
  title: string; description: string; location: string; participants: number;
  frequency: 'ONCE' | 'WEEKLY' | 'MONTHLY'; rule?: Record<string, unknown>; from: string; to?: string;
  start: string; end: string; items: ItemT[]; agenda?: Array<[string, string, string]>;
};

function datesOf(e: EventT): string[] {
  const from = `${YEAR}-${e.from}`;
  if (e.frequency === 'ONCE') return [from];
  const to = `${YEAR}-${e.to}`;
  const out: string[] = [];
  if (e.frequency === 'WEEKLY') {
    const days = e.rule!.byWeekdays as number[];
    for (let d = new Date(`${from}T00:00:00`); iso(d) <= to; d.setDate(d.getDate() + 1)) if (days.includes(isoDow(d))) out.push(iso(d));
    return out;
  }
  const pos = e.rule!.bySetPos as number;
  const wd = e.rule!.byWeekday as number;
  for (let m = Number(e.from.slice(0, 2)); m <= Number(e.to!.slice(0, 2)); m++) {
    const days: string[] = [];
    for (let d = new Date(YEAR, m - 1, 1); d.getMonth() === m - 1; d.setDate(d.getDate() + 1)) if (isoDow(d) === wd) days.push(iso(d));
    const pick = pos === -1 ? days[days.length - 1] : days[pos - 1];
    if (pick) out.push(pick);
  }
  return out;
}
const weekly = (byWeekdays: number[]) => ({ interval: 1, byWeekdays });
const nth = (bySetPos: number, byWeekday: number) => ({ interval: 1, monthlyMode: 'NTH_WEEKDAY', bySetPos, byWeekday });
const todayDow = isoDow(new Date(`${TODAY}T00:00:00`));

const CLUBS: Array<{ name: string; code: string; prefix: string; events: EventT[]; annual: Array<{ name: string; unit: string; price: number; qty: number; month: number }> }> = [
  {
    name: 'Trekking Club', code: 'TRE', prefix: 'tre',
    events: [
      { title: 'Weekly Trail Training', description: 'Evening stamina training on the riverside trail.', location: 'Saigon Riverside Park, Thu Duc', participants: 15, frequency: 'WEEKLY', rule: weekly([todayDow]), from: '01-05', to: '12-28', start: '18:00', end: '20:00',
        items: [
          { cat: 'Venue', name: 'Park entry', unit: 'person', price: 20000, mode: 'PER_PARTICIPANT', qty: 1 },
          { cat: 'Food & Drinks', name: 'Water and snacks', unit: 'person', price: 25000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Monthly Mountain Hike', description: 'Second Sunday day hike outside the city.', location: 'Meeting point: Netcompany office', participants: 20, frequency: 'MONTHLY', rule: nth(2, 7), from: '01-01', to: '12-31', start: '05:00', end: '17:00',
        items: [
          { cat: 'Transport', name: 'Coach bus', unit: 'trip', price: 4500000, mode: 'FIXED', qty: 1 },
          { cat: 'Operations', name: 'Local guide', unit: 'day', price: 1000000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Lunch', unit: 'person', price: 80000, mode: 'PER_PARTICIPANT', qty: 1 },
        ] },
      { title: 'Year-end Ba Den Mountain Trek', description: 'Sunrise trek to the top of Ba Den mountain to close the year.', location: 'Ba Den Mountain, Tay Ninh', participants: 30, frequency: 'ONCE', from: '12-19', start: '04:30', end: '18:00',
        items: [
          { cat: 'Transport', name: 'Coach bus', unit: 'trip', price: 6000000, mode: 'FIXED', qty: 1 },
          { cat: 'Venue', name: 'Cable car tickets', unit: 'person', price: 300000, mode: 'PER_PARTICIPANT', qty: 1 },
          { cat: 'Operations', name: 'Travel insurance', unit: 'person', price: 30000, mode: 'PER_PARTICIPANT', qty: 1 },
        ],
        agenda: [['04:30', '07:00', 'Bus to Tay Ninh'], ['07:00', '11:30', 'Trek to the summit'], ['11:30', '13:00', 'Lunch on top'], ['13:00', '18:00', 'Cable car down and bus back']] },
    ],
    annual: [
      { name: 'Trekking poles', unit: 'pair', price: 450000, qty: 10, month: 2 },
      { name: 'First-aid kits', unit: 'kit', price: 600000, qty: 3, month: 3 },
    ],
  },
  {
    name: 'Board Game Club', code: 'BGC', prefix: 'bgc',
    events: [
      { title: 'Monday Board Game Night', description: 'Open tables every Monday: party games and euro games.', location: 'Netcompany Lounge, Floor 4', participants: 16, frequency: 'WEEKLY', rule: weekly([todayDow]), from: '01-05', to: '12-28', start: '18:00', end: '21:00',
        items: [
          { cat: 'Food & Drinks', name: 'Snacks and drinks', unit: 'person', price: 30000, mode: 'PER_PARTICIPANT', qty: 1 },
          { cat: 'Equipment', name: 'Game wear and sleeves', unit: 'session', price: 100000, mode: 'FIXED', qty: 1 },
        ] },
      { title: 'Monthly Strategy Tournament', description: 'Last Saturday: Catan and Ticket to Ride tournament.', location: 'Boardgame Station, District 3', participants: 24, frequency: 'MONTHLY', rule: nth(-1, 6), from: '02-01', to: '12-31', start: '13:00', end: '18:00',
        items: [
          { cat: 'Venue', name: 'Cafe table fee', unit: 'person', price: 50000, mode: 'PER_PARTICIPANT', qty: 1 },
          { cat: 'Prizes', name: 'Tournament prizes', unit: 'set', price: 1500000, mode: 'FIXED', qty: 1 },
        ] },
      { title: 'Year-end Board Game Marathon', description: '12 hours of board games with a big dinner.', location: 'Boardgame Station, District 3', participants: 40, frequency: 'ONCE', from: '12-12', start: '10:00', end: '22:00',
        items: [
          { cat: 'Venue', name: 'Whole cafe rental', unit: 'day', price: 5000000, mode: 'FIXED', qty: 1 },
          { cat: 'Food & Drinks', name: 'Meals', unit: 'person', price: 150000, mode: 'PER_PARTICIPANT', qty: 1 },
          { cat: 'Equipment', name: 'New games for the marathon', unit: 'set', price: 3000000, mode: 'FIXED', qty: 1 },
        ],
        agenda: [['10:00', '12:00', 'Warm-up party games'], ['13:00', '18:00', 'Heavy games block'], ['18:00', '19:30', 'Dinner'], ['19:30', '22:00', 'Finals and awards']] },
    ],
    annual: [
      { name: 'New board games', unit: 'game', price: 900000, qty: 6, month: 2 },
      { name: 'Card sleeves and storage boxes', unit: 'set', price: 400000, qty: 5, month: 4 },
    ],
  },
];

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const ds = app.get(DataSource);
  const planData = new PlanDataService(ds.getRepository(BudgetPlan));
  const q = (sql: string, p: unknown[] = []) => ds.query(sql, p);
  const one = async (sql: string, p: unknown[] = []) => (await q(sql, p))[0];
  async function insertMany(table: string, rows: Array<Record<string, unknown>>): Promise<string[]> {
    if (!rows.length) return [];
    const cols = Object.keys(rows[0]);
    const params: unknown[] = [];
    const values = rows.map((r) => `(${cols.map((c) => { params.push(r[c]); return `$${params.length}`; }).join(',')})`);
    return (await q(`INSERT INTO ${table} (${cols.map((c) => `"${c}"`).join(',')}) VALUES ${values.join(',')} RETURNING id`, params)).map((x: { id: string }) => x.id);
  }
  const insert = async (table: string, row: Record<string, unknown>) => (await insertMany(table, [row]))[0];

  for (const c of CLUBS) {
    if (await one(`SELECT id FROM club WHERE name = $1`, [c.name])) throw new Error(`${c.name} already exists: nothing done`);
    if (await one(`SELECT id FROM "user" WHERE email = $1`, [`${c.prefix}.owner@net.com`])) throw new Error(`${c.prefix}.owner@net.com already exists`);
  }
  const chairman = await one(`SELECT id FROM "user" WHERE role_name = 'CHAIRMAN' AND is_active ORDER BY created_at LIMIT 1`);
  const operating = await one(`SELECT id FROM fiscal_year WHERE year = $1`, [YEAR]);
  const planning = await one(`SELECT id FROM fiscal_year WHERE year = $1`, [YEAR + 1]);
  if (!chairman || !operating || !planning) throw new Error('Need the Chairman and both fiscal years');
  const password = hashSync(PASSWORD, 10);
  const accounts: Array<{ email: string; role: string; club: string }> = [];

  for (const c of CLUBS) {
    const clubId = await insert('club', { name: c.name, status: 'ACTIVE' });
    const users = [
      { name: `${c.name} Owner`, email: `${c.prefix}.owner@net.com`, role: 'CLUB_OWNER' },
      ...[1, 2, 3, 4, 5].map((n) => ({ name: `${c.name} Contributor ${n}`, email: `${c.prefix}.con${n}@net.com`, role: 'CONTRIBUTOR' })),
    ];
    const userIds = await insertMany('"user"', users.map((u) => ({ name: u.name, email: u.email, password, role_name: u.role, club_id: clubId })));
    users.forEach((u) => accounts.push({ email: u.email, role: u.role, club: c.name }));
    const owner = userIds[0];

    // ── plan of the operating year: built last September, approved last October ──
    const created = `${YEAR - 1}-09-25`;
    const planId = await insert('budget_plan', { code: `BP-${YEAR}-${c.code}`, club_id: clubId, fiscal_year_id: operating.id, status: 'DRAFT', created_at: at(created), updated_at: at(created) });
    const eventIds: string[] = [];
    for (const [ei, e] of c.events.entries()) {
      const dates = datesOf(e);
      const eventId = await insert('event', {
        budget_plan_id: planId, title: e.title, description: e.description, location: e.location, expected_participants: e.participants,
        frequency: e.frequency, recurrence_rule: e.rule ? JSON.stringify(e.rule) : null, start_date: dates[0], end_date: dates[dates.length - 1],
        start_time: e.start, end_time: e.end, approval_state: 'DRAFT', created_by: owner, created_at: at(created, '10:00'), updated_at: at(created, '10:00'),
      });
      eventIds.push(eventId);
      const occIds = await insertMany('occurrence', dates.map((d) => ({ event_id: eventId, occurrence_date: d, start_time: e.start, end_time: e.end, source: e.frequency === 'ONCE' ? 'MANUAL' : 'RULE', status: 'PLANNED' })));
      const cats = [...new Set(e.items.map((i) => i.cat))];
      const catIds = await insertMany('item_category', cats.map((name, sort) => ({ event_id: eventId, name, sort_order: sort + 1 })));
      const itemIds = await insertMany('item', e.items.map((it, n) => ({
        event_id: eventId, category_id: catIds[cats.indexOf(it.cat)], code: `${c.code}-${pad(ei + 1)}${pad(n + 1)}`, name: it.name, unit: it.unit,
        unit_price: it.price, quantity_mode: it.mode, quantity: it.qty, approval_state: 'DRAFT',
      })));
      await insertMany('item_selection', itemIds.flatMap((item_id) => occIds.map((occurrence_id) => ({ item_id, occurrence_id }))));
      if (e.agenda) await insertMany('agenda_item', e.agenda.map(([s, en, title], sort) => ({ event_id: eventId, sort_order: sort, start_time: s, end_time: en, title })));
      await insertMany('assignment', userIds.slice(0, 3).map((user_id, n) => ({ event_id: eventId, user_id, responsibility: ['Lead coordinator', 'Logistics and budget', 'Communication'][n] })));
    }
    await insertMany('annual_purchase_item', c.annual.map((a) => ({ budget_plan_id: planId, code: `${c.code}-AP`, name: a.name, unit: a.unit, unit_price: a.price, quantity: a.qty, expected_month: a.month, approval_state: 'DRAFT' })));

    // round 1 approved (snapshot / targets from the backend helpers)
    const snap = planData.snapshot(await planData.load(planId));
    const submitted = at(`${YEAR - 1}-10-20`, '10:00');
    const reviewed = at(`${YEAR - 1}-10-24`, '15:00');
    const sid = await insert('review_submission', {
      budget_plan_id: planId, sequence_no: 1, submit_type: 'ORIGIN', status: 'APPROVED', snapshot: JSON.stringify(snap),
      snapshot_total: snap.totals.grandTotal, submitted_by: owner, submitted_at: submitted, reviewed_by: chairman.id, reviewed_at: reviewed,
      created_at: submitted, updated_at: reviewed,
    });
    await insertMany('review_item', listTargets(snap).map((t) => ({ submission_id: sid, target_type: t.targetType, target_id: t.targetId, field_name: null, decision: 'APPROVED', decided_by: chairman.id, decided_at: reviewed, created_at: reviewed })));
    await q(`UPDATE event SET approval_state = 'APPROVED' WHERE id = ANY($1)`, [eventIds]);
    await q(`UPDATE item SET approval_state = 'APPROVED' WHERE event_id = ANY($1)`, [eventIds]);
    await q(`UPDATE annual_purchase_item SET approval_state = 'APPROVED' WHERE budget_plan_id = $1`, [planId]);
    await q(`UPDATE budget_plan SET status = 'OPERATING', latest_submission_id = $2, approved_submission_id = $2, approved_total = $3 WHERE id = $1`, [planId, sid, snap.totals.grandTotal]);

    // what happened so far: past sessions held (a few called off), today's and later ones scheduled
    const occ: Array<{ id: string; d: string }> = await q(`SELECT id, to_char(occurrence_date, 'YYYY-MM-DD') AS d FROM occurrence WHERE event_id = ANY($1) ORDER BY occurrence_date`, [eventIds]);
    const past = occ.filter((o) => o.d < TODAY);
    const cancelled = past.filter((_, i) => i % 13 === 6).map((o) => o.id);
    await q(`UPDATE occurrence SET status = 'COMPLETED' WHERE id = ANY($1)`, [past.map((o) => o.id).filter((id) => !cancelled.includes(id))]);
    if (cancelled.length) await q(`UPDATE occurrence SET status = 'CANCELLED', note = 'Heavy rain' WHERE id = ANY($1)`, [cancelled]);
    await q(`UPDATE occurrence SET status = 'SCHEDULED' WHERE id = ANY($1)`, [occ.filter((o) => o.d >= TODAY).map((o) => o.id)]);
    // the Monday session of today runs all day, so it shows as on-going during the demo
    await q(`UPDATE occurrence SET start_time = '08:00', end_time = '23:00', note = 'Extended session today' WHERE event_id = $1 AND occurrence_date = $2`, [eventIds[0], TODAY]);

    // ── planning year: empty draft plan ──
    await insert('budget_plan', { code: `BP-${YEAR + 1}-${c.code}`, club_id: clubId, fiscal_year_id: planning.id, status: 'DRAFT' });
    console.log(`${c.name}: plan BP-${YEAR}-${c.code} operating (${occ.length} sessions, ${snap.totals.grandTotal.toLocaleString('vi-VN')} VND), BP-${YEAR + 1}-${c.code} empty draft`);
  }
  console.table(accounts);
  console.log(`Password of every account: ${PASSWORD}`);
  await app.close();
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
  process.exit(1);
});
