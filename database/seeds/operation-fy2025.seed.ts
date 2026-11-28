import dataSource from "../typeorm.datasource";

/**
 * Event-operation demo data: a CLOSED FY2025 plan of the Gaming Club with events whose sessions
 * were held (COMPLETED), called off (CANCELLED) or never updated (still SCHEDULED, so "needs update").
 *
 * Adds rows only (never wipes). Stops if BP-2025-GAM already exists.
 * Run: npm run seed:fy2025 -w @adma/database
 */

const YEAR = 2025;
const CLUB_NAME = "Gaming Club";
const PLAN_CODE = `BP-${YEAR}-GAM`;

type Session = { date: string; status: "COMPLETED" | "CANCELLED" | "SCHEDULED"; note: string | null };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Every weekday (0 = Sun … 6 = Sat) between two dates. */
function weekly(from: string, to: string, weekdays: number[]): string[] {
  const out: string[] = [];
  for (let d = new Date(`${from}T00:00:00`); iso(d) <= to; d.setDate(d.getDate() + 1)) {
    if (weekdays.includes(d.getDay())) out.push(iso(d));
  }
  return out;
}

/** n-th weekday of every month between two months. */
function monthlyNth(fromMonth: number, toMonth: number, weekday: number, nth: number): string[] {
  const out: string[] = [];
  for (let m = fromMonth; m <= toMonth; m++) {
    const d = new Date(YEAR, m - 1, 1);
    while (d.getDay() !== weekday) d.setDate(d.getDate() + 1);
    d.setDate(d.getDate() + 7 * (nth - 1));
    out.push(iso(d));
  }
  return out;
}

const EVENTS = [
  {
    title: "Friday Game Night",
    description: "Weekly open play night: console tournaments and board games.",
    location: "Netcompany Lounge, Floor 4",
    participants: 25,
    frequency: "WEEKLY",
    rule: { interval: 1, byWeekdays: [5] },
    start: "19:00",
    end: "21:30",
    dates: weekly(`${YEAR}-03-07`, `${YEAR}-12-26`, [5]),
    // a few nights called off, the last two never closed
    status: (i: number, n: number): Session["status"] => (i >= n - 2 ? "SCHEDULED" : i % 9 === 4 ? "CANCELLED" : "COMPLETED"),
    cancelNote: "Office closed / not enough players",
    items: [
      { category: "Food & Drinks", code: "GN-SNK", name: "Snacks and drinks", unit: "person", price: 30000, mode: "PER_PARTICIPANT", qty: 1 },
      { category: "Equipment", code: "GN-CTL", name: "Controller and cable wear", unit: "set", price: 150000, mode: "FIXED", qty: 1 },
    ],
  },
  {
    title: "Monthly Strategy Workshop",
    description: "Second Saturday of the month: strategy game coaching for new members.",
    location: "Meeting Room Saigon, Floor 6",
    participants: 15,
    frequency: "MONTHLY",
    rule: { interval: 1, monthlyMode: "NTH_WEEKDAY", bySetPos: 2, byWeekday: 6 },
    start: "09:00",
    end: "11:30",
    dates: monthlyNth(2, 12, 6, 2),
    status: (i: number, n: number): Session["status"] => (i === 5 ? "CANCELLED" : i === n - 1 ? "SCHEDULED" : "COMPLETED"),
    cancelNote: "Coach unavailable",
    items: [
      { category: "Venue", code: "WS-ROOM", name: "Room setup", unit: "session", price: 400000, mode: "FIXED", qty: 1 },
      { category: "Food & Drinks", code: "WS-TEA", name: "Tea break", unit: "person", price: 40000, mode: "PER_PARTICIPANT", qty: 1 },
    ],
  },
  {
    title: "Autumn Esports Championship 2025",
    description: "One-day inter-department esports championship.",
    location: "Apex Lounge, 88 Ham Nghi, District 1",
    participants: 80,
    frequency: "ONCE",
    rule: null,
    start: "08:00",
    end: "17:00",
    dates: [`${YEAR}-10-12`],
    status: (): Session["status"] => "COMPLETED",
    cancelNote: null,
    items: [
      { category: "Venue", code: "CH-VEN", name: "Venue rental", unit: "day", price: 12000000, mode: "FIXED", qty: 1 },
      { category: "Prizes", code: "CH-PRZ", name: "Prizes and trophies", unit: "set", price: 3000000, mode: "FIXED", qty: 1 },
      { category: "Food & Drinks", code: "CH-LUN", name: "Lunch", unit: "person", price: 80000, mode: "PER_PARTICIPANT", qty: 1 },
    ],
  },
] as const;

async function run(): Promise<void> {
  await dataSource.initialize();
  try {
    await dataSource.transaction(async (m) => {
      const [club] = await m.query(`SELECT id FROM club WHERE name = $1`, [CLUB_NAME]);
      if (!club) throw new Error(`${CLUB_NAME} not found`);
      const [exists] = await m.query(`SELECT id FROM budget_plan WHERE code = $1`, [PLAN_CODE]);
      if (exists) throw new Error(`${PLAN_CODE} already exists: nothing to do`);
      const members: Array<{ id: string; role_name: string }> = await m.query(
        `SELECT id, role_name FROM "user" WHERE club_id = $1 ORDER BY role_name DESC, email`,
        [club.id],
      );
      const owner = members.find((u) => u.role_name === "CLUB_OWNER");
      const [chairman] = await m.query(`SELECT id FROM "user" WHERE role_name = 'CHAIRMAN' LIMIT 1`);

      let [fy] = await m.query(`SELECT id FROM fiscal_year WHERE year = $1`, [YEAR]);
      if (!fy) {
        [fy] = await m.query(
          `INSERT INTO fiscal_year (year, status, target_budget_pool, planning_open_date, planning_deadline_date, published_at, published_by)
           VALUES ($1, 'CLOSED', 1800000000, $2, $3, $4, $5) RETURNING id`,
          [YEAR, `${YEAR - 1}-10-01`, `${YEAR - 1}-12-15`, `${YEAR - 1}-10-01T09:00:00+07:00`, chairman?.id ?? null],
        );
      }

      const [plan] = await m.query(
        `INSERT INTO budget_plan (code, club_id, fiscal_year_id, status) VALUES ($1, $2, $3, 'CLOSED') RETURNING id`,
        [PLAN_CODE, club.id, fy.id],
      );

      let planTotal = 0;
      for (const ev of EVENTS) {
        const [event] = await m.query(
          `INSERT INTO event (budget_plan_id, title, description, location, expected_participants, frequency, recurrence_rule,
             start_date, end_date, start_time, end_time, approval_state, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'APPROVED', $12) RETURNING id`,
          [plan.id, ev.title, ev.description, ev.location, ev.participants, ev.frequency, ev.rule ? JSON.stringify(ev.rule) : null,
            ev.dates[0], ev.dates[ev.dates.length - 1], ev.start, ev.end, owner?.id ?? null],
        );

        const occurrenceIds: Array<{ id: string; status: string }> = [];
        for (const [i, date] of ev.dates.entries()) {
          const status = ev.status(i, ev.dates.length);
          const [o] = await m.query(
            `INSERT INTO occurrence (event_id, occurrence_date, start_time, end_time, source, status, note)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
            [event.id, date, ev.start, ev.end, ev.frequency === "ONCE" ? "MANUAL" : "RULE", status, status === "CANCELLED" ? ev.cancelNote : null],
          );
          occurrenceIds.push({ id: o.id, status });
        }

        const categories = new Map<string, string>();
        for (const [sort, name] of [...new Set(ev.items.map((it) => it.category))].entries()) {
          const [c] = await m.query(`INSERT INTO item_category (event_id, name, sort_order) VALUES ($1, $2, $3) RETURNING id`, [event.id, name, sort + 1]);
          categories.set(name, c.id);
        }
        for (const it of ev.items) {
          const [item] = await m.query(
            `INSERT INTO item (event_id, category_id, code, name, unit, unit_price, quantity_mode, quantity, approval_state)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'APPROVED') RETURNING id`,
            [event.id, categories.get(it.category), it.code, it.name, it.unit, it.price, it.mode, it.qty],
          );
          for (const o of occurrenceIds) {
            await m.query(`INSERT INTO item_selection (item_id, occurrence_id) VALUES ($1, $2)`, [item.id, o.id]);
          }
          const perSession = it.price * (it.mode === "PER_PARTICIPANT" ? it.qty * ev.participants : it.qty);
          planTotal += perSession * occurrenceIds.filter((o) => o.status !== "CANCELLED").length;
        }

        for (const [i, member] of members.slice(0, 2).entries()) {
          await m.query(`INSERT INTO assignment (event_id, user_id, responsibility) VALUES ($1, $2, $3)`, [
            event.id,
            member.id,
            i === 0 ? "Lead coordinator" : "Logistics",
          ]);
        }
        console.log(`${ev.title}: ${occurrenceIds.length} sessions`);
      }
      await m.query(`UPDATE budget_plan SET approved_total = $2 WHERE id = $1`, [plan.id, planTotal]);
      console.log(`${PLAN_CODE} seeded, total ${planTotal.toLocaleString("vi-VN")} VND`);
    });
  } finally {
    await dataSource.destroy();
  }
}

void run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
