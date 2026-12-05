/**
 * One-off data fix (2026-12-05), Melissa's decision: verified listings with no verified date get
 * July 2026 (when most were checked, per their notes), so listing pages show "Verified July 2026".
 * Dates update as listings are re-verified. Only active, verified listings with no date change;
 * nothing else on them is touched (updated_at stays as is).
 *   npm run data -- scripts/data/verified-july-2026-12-05.mts            # dry run
 *   npm run data -- scripts/data/verified-july-2026-12-05.mts --apply    # make the change
 */
import { sql } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';

const apply = process.argv.includes('--apply');
// Mid-July, noon Pacific: reads as July 2026 in any US time zone.
const JULY = Math.floor(Date.UTC(2026, 6, 15, 19, 0, 0) / 1000);
const WHERE = sql`is_active = 1 and verification_status = 'verified' and verified_at is null`;
console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
const [n] = (await db.all(sql`select count(*) as n from resources where ${WHERE}`)) as { n: number }[];
const [d] = (await db.all(sql`select count(*) as n from resources where is_active = 1 and verification_status = 'verified' and verified_at is not null`)) as { n: number }[];
console.log(`verified listings with no date (will get July 2026): ${n.n}`);
console.log(`verified listings that already have a date (unchanged): ${d.n}`);
if (Number(n.n) > 600) console.log('STOPPED: unexpected count');
else if (!apply) console.log('\nDry run only. Re-run with --apply.');
else {
  await db.run(sql`update resources set verified_at = ${JULY} where ${WHERE}`);
  const [m] = (await db.all(sql`select count(*) as n from resources where ${WHERE}`)) as { n: number }[];
  console.log(`\nDone. Verified listings still without a date: ${m.n}`);
}
client.close();
