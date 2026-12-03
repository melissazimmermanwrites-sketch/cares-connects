/**
 * One-off data fix (2026-12-01), from Melissa the same day: FieldHaven is open daily 10 AM-4 PM
 * (the listing said 11 AM-4 PM).
 * Notes show publicly as "Good to know". Status unchanged.
 *   npm run data -- scripts/data/fixes-2026-12-01f.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-01f.mts --apply    # make the change
 */
import { and, eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const NAME = 'FieldHaven Feline Center';
const OLD = '(daily 11 AM-4 PM adoptions)';
const NEW =
  '(open daily 10 AM-4 PM)';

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
console.log(`UPDATE #${r.id} "${r.name}": hours -> daily 10 AM-4 PM`);
if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}
await db
  .update(resources)
  .set({ notes: (r.notes ?? '').replace(OLD, NEW), updatedBy: 'data-fix: fixes-2026-12-01f', updatedAt: new Date() })
  .where(eq(resources.id, r.id));
console.log('\nDone.');
client.close();
