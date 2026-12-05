/**
 * Check (2026-12-05) for D10: does the search_events table exist on live, and how many records.
 * With --apply, also deletes the one test record made to confirm logging works (query exactly
 * "cares logging test") and any actions tied to it. Touches nothing else.
 */
import { sql } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
const apply = process.argv.includes('--apply');
console.log(`${apply ? 'APPLYING to' : 'Read-only check of'} ${describeTarget(DATABASE_URL)}`);
const tables = (await db.all(sql`select name from sqlite_master where type = 'table' and name in ('search_events','search_actions')`)) as { name: string }[];
console.log(`CHECK tables: ${tables.map((t) => t.name).join(', ') || 'none'}`);
if (tables.length === 2) {
  const rows = (await db.all(sql`select id, day, query, county, source, result_count from search_events order by id desc limit 5`)) as Record<string, unknown>[];
  const [n] = (await db.all(sql`select count(*) as n from search_events`)) as { n: number }[];
  console.log(`CHECK search_events rows: ${n.n}`);
  for (const r of rows) console.log(`CHECK latest: ${JSON.stringify(r)}`);
  if (apply) {
    await db.run(sql`delete from search_actions where event_id in (select id from search_events where query = 'cares logging test')`);
    await db.run(sql`delete from search_events where query = 'cares logging test'`);
    const [m] = (await db.all(sql`select count(*) as n from search_events`)) as { n: number }[];
    console.log(`CHECK after removing the test record: ${m.n}`);
  }
}
client.close();
