/**
 * One-off data fix (2026-12-05), approved by Melissa (D2): deletes IRS candidates (discoveries)
 * outside Placer and Sacramento counties, including the ones with no county. Keeps every candidate
 * linked to one of our listings. Listings are not touched. The rows can be re-imported from the
 * IRS file, and Turso point-in-time restore covers 10 days. The import itself now keeps only the
 * two counties (DISCOVERY_COUNTY_SLUGS, D3), so these rows won't come back.
 *   npm run data -- scripts/data/prune-irs-2026-12-05.mts            # dry run (counts only)
 *   npm run data -- scripts/data/prune-irs-2026-12-05.mts --apply    # delete
 */
import { sql } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';

const apply = process.argv.includes('--apply');
console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
const OUTSIDE = sql`d.resource_id is null and (d.county_id is null or d.county_id not in (select id from counties where slug in ('placer','sacramento')))`;
const count = async (label: string, where: ReturnType<typeof sql>) => {
  const [r] = (await db.all(sql`select count(*) as n from discoveries d where ${where}`)) as { n: number }[];
  console.log(`${label}: ${r.n}`);
  return Number(r.n);
};
const total = await count('all candidates', sql`1 = 1`);
const out = await count('to delete (outside the two counties or no county, not linked)', OUTSIDE);
await count('kept: in Placer or Sacramento', sql`d.county_id in (select id from counties where slug in ('placer','sacramento'))`);
await count('kept: linked to a listing outside the two counties', sql`d.resource_id is not null and coalesce(d.county_id, 0) not in (select id from counties where slug in ('placer','sacramento'))`);
if (out > 30000 || out > total) console.log('\nSTOPPED: unexpected count, nothing deleted');
else if (!apply) console.log('\nDry run only. Re-run with --apply to delete.');
else {
  await db.run(sql`delete from discoveries where ein in (select d.ein from discoveries d where ${OUTSIDE})`);
  await count('\nDone. Candidates left', sql`1 = 1`);
}
client.close();
