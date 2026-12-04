/**
 * Read-only report (2026-12-04): how much of the database is outside Placer and Sacramento
 * counties. Changes nothing, with or without --apply.
 *   npm run data -- scripts/data/scope-report-2026-12-04.mts
 */
import { desc, sql } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { discoveryRuns } from '../../src/server/db/schema';

console.log(`Read-only report from ${describeTarget(DATABASE_URL)}\n`);
const q = async (label: string, query: ReturnType<typeof sql>) => {
  const rows = (await db.all(query)) as Record<string, unknown>[];
  console.log(`== ${label}`);
  for (const r of rows) console.log('  ' + Object.values(r).join(' | '));
};

await q('counties table', sql`select count(*) as n from counties`);
await q(
  'IRS candidates (discoveries) by status and area',
  sql`select d.status, case when c.slug in ('placer','sacramento') then 'placer/sacramento' when c.slug is null then 'no county' else 'other county' end as area, count(*) as n, sum(d.resource_id is not null) as linked
      from discoveries d left join counties c on c.id = d.county_id group by 1,2 order by 1,2`,
);
await q(
  'Other-county candidates linked to a listing',
  sql`select d.ein, d.name, c.name, d.resource_id from discoveries d left join counties c on c.id = d.county_id
      where d.resource_id is not null and coalesce(c.slug,'') not in ('placer','sacramento') limit 40`,
);
await q(
  'Listings (resources) by area, active/archived',
  sql`select r.is_active, case when r.statewide then 'statewide'
        when exists (select 1 from resource_counties rc join counties c on c.id = rc.county_id where rc.resource_id = r.id and c.slug in ('placer','sacramento')) then 'placer/sacramento'
        when exists (select 1 from resource_counties rc where rc.resource_id = r.id) then 'other counties only' else 'no county' end as area,
        r.verification_status, count(*) from resources r group by 1,2,3 order by 1,2,3`,
);
await q(
  'Active listings with no Placer/Sacramento county and not statewide',
  sql`select r.id, r.name, r.verification_status, (select group_concat(c.name) from resource_counties rc join counties c on c.id = rc.county_id where rc.resource_id = r.id) as counties
      from resources r where r.is_active = 1 and not r.statewide
      and not exists (select 1 from resource_counties rc join counties c on c.id = rc.county_id where rc.resource_id = r.id and c.slug in ('placer','sacramento'))
      order by r.id limit 60`,
);
const runs = await db.select().from(discoveryRuns).orderBy(desc(discoveryRuns.id)).limit(5);
console.log('== Last discovery runs');
for (const r of runs)
  console.log(
    `  #${r.id} ${r.status} by ${r.triggeredBy} ${r.startedAt.toISOString()} read=${r.rowsRead} matched=${r.rowsMatched} new=${r.newCount}`,
  );
client.close();
