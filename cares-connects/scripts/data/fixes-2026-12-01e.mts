/**
 * One-off data fix (2026-12-01), requested by Melissa the same day: keep Serna Village listed
 * while its waitlist is closed, and tell people to contact Cottage Housing about availability.
 * Notes show publicly as "Good to know". Stays Needs Verification (phone not yet confirmed).
 *   npm run data -- scripts/data/fixes-2026-12-01e.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-01e.mts --apply    # make the change
 */
import { and, eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const NAME = 'Cottage Housing, Inc. (Serna Village)';
const OLD = 'Waitlist reported CLOSED as of late 2025; applicants directed to monitor sacwaitlist.com. Confirm phone before referral.';
const NEW =
  'The waitlist was closed as of December 2026 but can reopen. Call Cottage Housing at (916) 646-4080 or check sacwaitlist.com to ask about current availability.';

function fail(msg: string): never {
  console.error(`STOPPED, nothing changed: ${msg}`);
  client.close();
  process.exit(1);
}

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
const found = await db.select().from(resources).where(and(eq(resources.isActive, true), eq(resources.name, NAME)));
if (found.length !== 1) fail(`expected one active listing named "${NAME}", found ${found.length}`);
const r = found[0];
if (!(r.notes ?? '').includes(OLD)) fail('notes text to replace was not found (already fixed?)');
console.log('BEFORE:', JSON.stringify({ id: r.id, notes: r.notes }));
console.log(`UPDATE #${r.id} "${r.name}": waitlist note -> contact for availability`);
if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}
await db
  .update(resources)
  .set({ notes: (r.notes ?? '').replace(OLD, NEW), updatedBy: 'data-fix: fixes-2026-12-01e', updatedAt: new Date() })
  .where(eq(resources.id, r.id));
console.log('\nDone.');
client.close();
