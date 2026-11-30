/**
 * Makes the operating year look alive (adds only, never wipes):
 * - agenda items for every operating event that has none
 * - for ~5 sessions per event (2 just held, today's / the next one, 2 coming):
 *   milestones + tasks (assigned to club members) and discussion threads with replies
 * Sessions that already have milestones / threads are skipped, so it can run again safely.
 *
 * Run: npx ts-node -r tsconfig-paths/register src/scripts/seed-operation-life.ts
 */
import 'reflect-metadata';
process.env.DISABLE_JOBS = 'true';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from 'src/modules/app/app.module';

const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const YEAR = Number(TODAY.slice(0, 4));
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T>(list: T[]) => list[Math.floor(rnd() * list.length)];
const pad = (n: number) => String(n).padStart(2, '0');
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const at = (date: string, time: string) => `${date}T${time}:00+07:00`;
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toTime = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;

type Kind = 'sport' | 'match' | 'music' | 'outdoor' | 'class' | 'games' | 'show' | 'meeting';
function kindOf(title: string): Kind {
  const t = title.toLowerCase();
  if (/(cup|tournament|league|championship|final|match|series)/.test(t)) return 'match';
  if (/(concert|exhibition|festival|awards|screening|marathon|party|fest)/.test(t)) return 'show';
  if (/(rehearsal|karaoke|open mic|busking|carol)/.test(t)) return 'music';
  if (/(walk|hike|trek|trail|sprint|photo|camp|trip)/.test(t)) return 'outdoor';
  if (/(class|workshop|clinic|beginner|critique|lesson|studio)/.test(t)) return 'class';
  if (/(meeting|committee)/.test(t)) return 'meeting';
  if (/(game|board|lan|jam)/.test(t)) return 'games';
  return 'sport';
}

const AGENDA: Record<Kind, string[]> = {
  sport: ['Check-in and warm-up', 'Drills and technique', 'Practice games', 'Cool-down and wrap-up'],
  match: ['Team check-in', 'Group stage', 'Knock-out rounds', 'Final and awards'],
  music: ['Sound check', 'Run-through', 'Song by song polishing', 'Wrap-up and next steps'],
  outdoor: ['Gather and safety briefing', 'On the route', 'Break and group photo', 'Head back and recap'],
  class: ['Welcome and goals', 'Lesson', 'Hands-on practice', 'Q&A and homework'],
  games: ['Set up the tables', 'Open play', 'Featured game of the night', 'Pack up the games'],
  show: ['Set-up and rehearsal', 'Doors open', 'Main programme', 'Closing and tear-down'],
  meeting: ['Last month recap', 'Budget and spending check', 'Plan next sessions', 'Action items'],
};

const MILESTONES: Record<Kind, Array<{ title: string; tasks: Array<[string, 'LOW' | 'MEDIUM' | 'HIGH']> }>> = {
  sport: [
    { title: 'Preparation', tasks: [['Confirm the court booking', 'HIGH'], ['Bring shuttlecocks / balls and first-aid kit', 'MEDIUM'], ['Post the attendance poll', 'LOW']] },
    { title: 'On the day', tasks: [['Take attendance', 'MEDIUM'], ['Collect the receipt from the venue', 'HIGH']] },
  ],
  match: [
    { title: 'Registration', tasks: [['Close the team registration', 'HIGH'], ['Draw the brackets', 'MEDIUM']] },
    { title: 'Logistics', tasks: [['Confirm referees', 'HIGH'], ['Order trophies and medals', 'MEDIUM'], ['Book lunch for players', 'MEDIUM']] },
    { title: 'Match day', tasks: [['Set up the scoreboard', 'MEDIUM'], ['Photos and results post', 'LOW']] },
  ],
  music: [
    { title: 'Preparation', tasks: [['Share the set list', 'MEDIUM'], ['Check the instruments and cables', 'HIGH']] },
    { title: 'Session', tasks: [['Record the run-through', 'LOW'], ['Note the songs to fix', 'MEDIUM']] },
  ],
  outdoor: [
    { title: 'Planning', tasks: [['Check the weather forecast', 'HIGH'], ['Confirm transport', 'HIGH'], ['Send the packing list', 'LOW']] },
    { title: 'On the route', tasks: [['Head count at every stop', 'HIGH'], ['Share the photo album', 'LOW']] },
  ],
  class: [
    { title: 'Before the class', tasks: [['Confirm the trainer', 'HIGH'], ['Prepare the slides / materials', 'MEDIUM']] },
    { title: 'After the class', tasks: [['Send the homework', 'LOW'], ['Collect feedback', 'MEDIUM']] },
  ],
  games: [
    { title: 'Preparation', tasks: [['Pick the games of the night', 'MEDIUM'], ['Buy snacks and drinks', 'MEDIUM'], ['Charge controllers / sort the boxes', 'LOW']] },
    { title: 'During the session', tasks: [['Welcome new members', 'MEDIUM'], ['Clean up and count the pieces', 'LOW']] },
  ],
  show: [
    { title: 'Two weeks before', tasks: [['Confirm the venue contract', 'HIGH'], ['Book stage and sound', 'HIGH'], ['Design the poster', 'MEDIUM']] },
    { title: 'Week of the event', tasks: [['Send the invitation to all employees', 'MEDIUM'], ['Final rehearsal', 'HIGH']] },
    { title: 'On the day', tasks: [['Registration desk', 'MEDIUM'], ['Photos and recap post', 'LOW']] },
  ],
  meeting: [
    { title: 'Before the meeting', tasks: [['Prepare the spending summary', 'HIGH'], ['Collect topics from members', 'LOW']] },
    { title: 'After the meeting', tasks: [['Send the minutes', 'MEDIUM']] },
  ],
};

const THREADS: Record<Kind, Array<{ title: string; body: string; comments: string[] }>> = {
  sport: [
    { title: 'Who is coming this time?', body: 'Reply so we know how many courts we need.', comments: ['Count me in!', 'I will be 15 minutes late, start without me.', 'Bringing a friend from the QA team, OK?', 'Sure, the more the better.'] },
    { title: 'Equipment check', body: 'We are running low on shuttlecocks / balls.', comments: ['I can buy two more tubes on the way.', 'Please keep the receipt for the expense.', 'Done, receipt uploaded.'] },
  ],
  match: [
    { title: 'Brackets and schedule', body: 'Draft brackets are in the drive, please check your team.', comments: ['Our team name is misspelled :)', 'Fixed, thanks!', 'Can we swap our first slot? Two players arrive late.', 'OK, moved you to the second round of the morning.'] },
    { title: 'Prizes', body: 'Ideas for prizes this year?', comments: ['Vouchers worked well last year.', 'Agree, plus medals for every finalist.', 'Keep it within the approved budget please.'] },
  ],
  music: [
    { title: 'Set list for this session', body: 'Proposed songs below, add yours.', comments: ['Can we add one acoustic song?', 'Yes, let us try it at the end.', 'I will bring the capo and spare strings.'] },
    { title: 'Studio booking', body: 'Studio confirmed, same room as last week.', comments: ['Great, the drum kit there is much better.', 'Please be on time, we only have 2.5 hours.'] },
  ],
  outdoor: [
    { title: 'Weather and route', body: 'Forecast looks OK, light rain in the afternoon.', comments: ['Bring a raincoat just in case.', 'Should we start 30 minutes earlier?', 'Good idea, new meeting time 5:30.', 'See you there!'] },
    { title: 'Carpool', body: 'Who needs a ride to the meeting point?', comments: ['Me please, I live in District 7.', 'I have 2 free seats from Binh Thanh.', 'Thanks, I will message you.'] },
  ],
  class: [
    { title: 'Materials for the class', body: 'Slides and exercise files are shared in the drive.', comments: ['Thanks! Do we need to install anything before?', 'Just the trial version, link in the slides.', 'Got it.'] },
    { title: 'Questions from last time', body: 'Post your questions here, the trainer will answer them first.', comments: ['How do we handle backlight photos?', 'Good one, we will start with that.'] },
  ],
  games: [
    { title: 'Game of the night', body: 'Vote for the featured game.', comments: ['Catan please!', 'Ticket to Ride, we have new players.', 'Let us do both, two tables.', 'Perfect.'] },
    { title: 'Snacks', body: 'Any requests for snacks this time?', comments: ['Less chips, more fruit maybe?', 'Noted, I will buy some fruit.'] },
  ],
  show: [
    { title: 'Run-sheet and roles', body: 'Run-sheet draft is ready, please check your role.', comments: ['I can handle the registration desk.', 'I will take photos.', 'Who is on stage management?', 'Me, with Contributor 2.'] },
    { title: 'Invitations', body: 'Invitation email goes out on Monday.', comments: ['Please add the map link.', 'Added, thanks!', 'Looks great, approved from my side.'] },
  ],
  meeting: [
    { title: 'Topics for this meeting', body: 'Add the topics you want to discuss.', comments: ['Budget left for December events.', 'New members onboarding.', 'Both added to the agenda.'] },
  ],
};

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const ds = app.get(DataSource);
  const q = (sql: string, p: unknown[] = []) => ds.query(sql, p);
  async function insertMany(table: string, rows: Array<Record<string, unknown>>): Promise<string[]> {
    const ids: string[] = [];
    if (!rows.length) return ids;
    const cols = Object.keys(rows[0]);
    const chunk = Math.max(1, Math.floor(60000 / cols.length));
    for (let i = 0; i < rows.length; i += chunk) {
      const params: unknown[] = [];
      const values = rows.slice(i, i + chunk).map((r) => `(${cols.map((c) => { params.push(r[c]); return c === 'assignee_ids' ? `$${params.length}::uuid[]` : `$${params.length}`; }).join(',')})`);
      ids.push(...(await q(`INSERT INTO ${table} (${cols.map((c) => `"${c}"`).join(',')}) VALUES ${values.join(',')} RETURNING id`, params)).map((x: { id: string }) => x.id));
    }
    return ids;
  }

  const chairman = (await q(`SELECT id FROM "user" WHERE role_name = 'CHAIRMAN' AND is_active ORDER BY created_at LIMIT 1`))[0];
  // operating events of the year: approved plans and approved ad-hoc requests
  const events: Array<{ id: string; title: string; location: string | null; start: string | null; end: string | null; club_id: string }> = await q(`
    SELECT e.id, e.title, e.location, to_char(e.start_time, 'HH24:MI') AS start, to_char(e.end_time, 'HH24:MI') AS end, COALESCE(bp.club_id, ar.club_id) AS club_id
    FROM event e
    JOIN fiscal_year fy ON fy.year = $1
    LEFT JOIN budget_plan bp ON bp.id = e.budget_plan_id AND bp.fiscal_year_id = fy.id AND bp.status = 'OPERATING'
    LEFT JOIN adhoc_request ar ON ar.id = e.adhoc_request_id AND ar.fiscal_year_id = fy.id AND ar.status = 'APPROVED' AND ar.deleted_at IS NULL
    WHERE bp.id IS NOT NULL OR ar.id IS NOT NULL`, [YEAR]);
  const members = new Map<string, string[]>();
  for (const r of await q(`SELECT club_id, id FROM "user" WHERE club_id IS NOT NULL AND is_active AND role_name IN ('CLUB_OWNER','CONTRIBUTOR') ORDER BY (role_name = 'CLUB_OWNER') DESC, email`)) {
    members.set(r.club_id, [...(members.get(r.club_id) ?? []), r.id]);
  }
  // tasks only go to people added to the event (its team)
  const eventTeam = new Map<string, string[]>();
  for (const r of await q(`SELECT event_id, user_id FROM assignment ORDER BY created_at, user_id`)) {
    eventTeam.set(r.event_id, [...(eventTeam.get(r.event_id) ?? []), r.user_id]);
  }
  const hasAgenda = new Set((await q(`SELECT DISTINCT event_id FROM agenda_item`)).map((r: { event_id: string }) => r.event_id));

  // 1. agenda
  const agendaRows: Array<Record<string, unknown>> = [];
  for (const e of events) {
    if (hasAgenda.has(e.id) || !e.start || !e.end) continue;
    const titles = AGENDA[kindOf(e.title)];
    const from = toMin(e.start);
    const span = Math.max(40, (toMin(e.end) > from ? toMin(e.end) : from + 120) - from);
    const parts = span < 90 ? 3 : 4;
    const step = Math.floor(span / parts / 5) * 5;
    for (let i = 0; i < parts; i++) {
      const s = from + i * step;
      agendaRows.push({ event_id: e.id, sort_order: i, start_time: toTime(s), end_time: toTime(i === parts - 1 ? from + span : s + step), title: titles[Math.min(i, titles.length - 1)] });
    }
  }
  await insertMany('agenda_item', agendaRows);

  // 2. sessions to bring to life
  const sessions: Array<{ id: string; event_id: string; d: string; status: string }> = await q(`
    SELECT o.id, o.event_id, to_char(o.occurrence_date, 'YYYY-MM-DD') AS d, o.status FROM occurrence o
    WHERE o.event_id = ANY($1) AND o.status IN ('COMPLETED','SCHEDULED')
      AND NOT EXISTS (SELECT 1 FROM milestone m WHERE m.occurrence_id = o.id)
      AND NOT EXISTS (SELECT 1 FROM thread t WHERE t.occurrence_id = o.id)
    ORDER BY o.occurrence_date`, [events.map((e) => e.id)]);
  const byEvent = new Map<string, typeof sessions>();
  for (const s of sessions) byEvent.set(s.event_id, [...(byEvent.get(s.event_id) ?? []), s]);

  let milestoneCount = 0, taskCount = 0, threadCount = 0, commentCount = 0;
  for (const e of events) {
    const list = byEvent.get(e.id) ?? [];
    const past = list.filter((s) => s.d < TODAY && s.status === 'COMPLETED').slice(-2);
    const next = list.filter((s) => s.d >= TODAY && s.status === 'SCHEDULED').slice(0, 3);
    const chosen = [...past, ...next];
    const team = members.get(e.club_id) ?? [];
    if (!team.length) continue;
    const kind = kindOf(e.title);

    for (const [n, s] of chosen.entries()) {
      const done = s.d < TODAY;
      const soonest = !done && n === past.length; // today's or the next session
      // milestones + tasks
      const ms = MILESTONES[kind];
      const milestoneIds = await insertMany('milestone', ms.map((m, i) => ({
        occurrence_id: s.id, title: m.title, deadline_time: e.start ? toTime(Math.max(0, toMin(e.start) - (ms.length - i) * 60)) : null,
        location: e.location, sort_order: i, created_by: team[0], created_at: at(addDays(s.d, -7), '09:00'),
      })));
      milestoneCount += milestoneIds.length;
      const taskRows: Array<Record<string, unknown>> = [];
      ms.forEach((m, i) => m.tasks.forEach(([title, priority], k) => {
        const status = done ? 'DONE' : soonest ? (i === 0 ? (k === 0 ? 'DONE' : 'IN_PROGRESS') : k === 0 ? 'IN_PROGRESS' : 'TODO') : i === 0 && k === 0 ? 'IN_PROGRESS' : 'TODO';
        const crew = eventTeam.get(e.id) ?? [];
        const who = crew.length ? [crew[(i + k) % crew.length], ...(rnd() < 0.3 ? [crew[(i + k + 1) % crew.length]] : [])] : [];
        taskRows.push({ milestone_id: milestoneIds[i], occurrence_id: s.id, title, priority, status, assignee_ids: [...new Set(who)], sort_order: k, created_by: team[0], created_at: at(addDays(s.d, -6), '10:00') });
      }));
      taskCount += (await insertMany('task', taskRows)).length;

      // threads + comments
      const threads = THREADS[kind].slice(0, soonest || n === 0 ? 2 : 1);
      for (const t of threads) {
        const opened = done ? addDays(s.d, -5) : addDays(TODAY, -3 + Math.floor(rnd() * 2));
        const author = pick(team);
        const [threadId] = await insertMany('thread', [{ occurrence_id: s.id, title: t.title, body: t.body, created_by: author, comment_count: 0, last_activity_at: at(opened, '09:00'), created_at: at(opened, '09:00') }]);
        threadCount++;
        let first: string | null = null;
        let last = at(opened, '09:00');
        for (const [ci, body] of t.comments.entries()) {
          // the board sometimes joins the discussion (threads are where the Chairman talks)
          const by = ci === t.comments.length - 1 && body.toLowerCase().includes('budget') && chairman ? chairman.id : team[(ci + 1) % team.length];
          const when = at(opened, toTime(9 * 60 + 30 + ci * 47));
          const [cid] = await insertMany('thread_comment', [{ thread_id: threadId, parent_id: first, reply_to_id: first, author_id: by, body, created_at: when }]);
          if (!first) first = cid;
          last = when;
          commentCount++;
        }
        await q(`UPDATE thread SET comment_count = $2, last_activity_at = $3 WHERE id = $1`, [threadId, t.comments.length, last]);
      }
    }
  }
  console.log(`Agenda items: ${agendaRows.length} · milestones: ${milestoneCount} · tasks: ${taskCount} · threads: ${threadCount} · comments: ${commentCount}`);
  await app.close();
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
  process.exit(1);
});
