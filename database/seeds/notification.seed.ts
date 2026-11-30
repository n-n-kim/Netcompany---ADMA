import dataSource from '../typeorm.datasource';

/**
 * Sample unread notifications built from real submissions, so every link opens a real page.
 * Board users get "submitted" / "comment" ones, club members "reviewed" / "comment" ones.
 * Re-running replaces the earlier sample rows (they end with an invisible marker).
 */
const TAG = '​'; // invisible marker on sample rows, so a re-run can replace them

type Row = { recipient_id: string; actor_id: string | null; type: string; title: string; body: string | null; link: string; minutesAgo: number };

async function run(): Promise<void> {
  await dataSource.initialize();
  try {
    const m = dataSource.manager;
    await m.query(`DELETE FROM notification WHERE body LIKE $1`, [`%${TAG}`]);

    const board: Array<{ id: string; name: string }> = await m.query(
      `SELECT id, name FROM "user" WHERE role_name IN ('CHAIRMAN','FINANCIAL_CONTROLLER') AND is_active AND deleted_at IS NULL`,
    );
    const chairman = (await m.query(`SELECT id, name FROM "user" WHERE role_name = 'CHAIRMAN' AND is_active AND deleted_at IS NULL LIMIT 1`))[0];

    // latest plan round of every club, and latest ad-hoc round
    const plans: Array<{ sid: string; seq: number; code: string; club_id: string; club: string; submitted_by: string }> = await m.query(`
      SELECT DISTINCT ON (bp.id) rs.id AS sid, rs.sequence_no AS seq, bp.code, bp.club_id, c.name AS club, rs.submitted_by
      FROM review_submission rs JOIN budget_plan bp ON bp.id = rs.budget_plan_id JOIN club c ON c.id = bp.club_id
      ORDER BY bp.id, rs.sequence_no DESC`);
    const adhocs: Array<{ sid: string; rid: string; code: string; title: string; club_id: string; club: string; submitted_by: string }> = await m.query(`
      SELECT DISTINCT ON (ar.id) rs.id AS sid, ar.id AS rid, ar.code, ar.title, ar.club_id, c.name AS club, rs.submitted_by
      FROM review_submission rs JOIN adhoc_request ar ON ar.id = rs.adhoc_request_id JOIN club c ON c.id = ar.club_id
      WHERE ar.deleted_at IS NULL
      ORDER BY ar.id, rs.sequence_no DESC`);

    const rows: Row[] = [];
    let t = 5;
    for (const p of plans) {
      const members: Array<{ id: string }> = await m.query(
        `SELECT id FROM "user" WHERE club_id = $1 AND role_name IN ('CLUB_OWNER','CONTRIBUTOR') AND is_active AND deleted_at IS NULL`,
        [p.club_id],
      );
      for (const b of board) {
        rows.push({ recipient_id: b.id, actor_id: p.submitted_by, type: 'SUBMITTED', title: `${p.club} submitted ${p.code}`, body: `Round #${p.seq}`, link: `/approval-queue/${p.sid}`, minutesAgo: (t += 7) });
      }
      for (const u of members) {
        rows.push({ recipient_id: u.id, actor_id: chairman?.id ?? null, type: 'REVIEWED', title: `The Chairman asked for changes on ${p.code}`, body: 'Please lower the catering cost of the year-end party.', link: `/planning/feedback/${p.sid}`, minutesAgo: (t += 11) });
        rows.push({ recipient_id: u.id, actor_id: chairman?.id ?? null, type: 'COMMENT', title: `${chairman?.name ?? 'Chairman'} commented on ${p.code}`, body: 'Can you split the venue cost per session?', link: `/planning/feedback/${p.sid}`, minutesAgo: (t += 3) });
      }
    }
    for (const a of adhocs) {
      const members: Array<{ id: string }> = await m.query(
        `SELECT id FROM "user" WHERE club_id = $1 AND role_name IN ('CLUB_OWNER','CONTRIBUTOR') AND is_active AND deleted_at IS NULL`,
        [a.club_id],
      );
      for (const b of board) {
        rows.push({ recipient_id: b.id, actor_id: a.submitted_by, type: 'SUBMITTED', title: `${a.club} submitted the ad-hoc event ${a.code}`, body: a.title, link: `/adhoc-review/${a.sid}`, minutesAgo: (t += 5) });
        rows.push({ recipient_id: b.id, actor_id: a.submitted_by, type: 'COMMENT', title: `${a.club} owner commented on ${a.code}`, body: 'We updated the venue as you asked.', link: `/adhoc-review/${a.sid}`, minutesAgo: (t += 2) });
      }
      for (const u of members) {
        rows.push({ recipient_id: u.id, actor_id: chairman?.id ?? null, type: 'REVIEWED', title: `Ad-hoc event ${a.code} was approved`, body: a.title, link: `/planning/adhoc/${a.rid}/rounds/${a.sid}`, minutesAgo: (t += 13) });
      }
    }

    for (const r of rows) {
      await m.query(
        `INSERT INTO notification (recipient_id, actor_id, type, title, body, link, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, now() - make_interval(mins => $7), now() - make_interval(mins => $7))`,
        [r.recipient_id, r.actor_id, r.type, r.title.slice(0, 200), `${r.body ?? ''}${TAG}`, r.link, r.minutesAgo],
      );
    }
    console.log(`Seeded ${rows.length} unread notifications for ${new Set(rows.map((r) => r.recipient_id)).size} users.`);
  } finally {
    await dataSource.destroy();
  }
}

void run().catch((error: unknown) => {
  console.error(error instanceof Error ? (error.stack ?? error.message) : String(error));
  process.exitCode = 1;
});
