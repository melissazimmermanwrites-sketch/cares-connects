/**
 * One-off data fix (2026-12-04), Melissa's decision: archive #348 "Sacramento County Probation
 * (Certified Batterers' Treatment Programs)". It is a court-ordered program list for people
 * convicted of domestic violence, filed under Domestic Violence / IPV alongside survivor services,
 * and it names private providers. Archived, not deleted: hidden from the site, kept in the admin
 * archive, restorable by setting is_active back on. Its page answers 404 with links to similar help.
 *   npm run data -- scripts/data/archive-348-2026-12-04.mts            # dry run
 *   npm run data -- scripts/data/archive-348-2026-12-04.mts --apply    # make the change
 */
import { eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ID = 348;
const NAME = "Sacramento County Probation (Certified Batterers' Treatment Programs)";
const ACTOR = 'data-fix: archive-348-2026-12-04';
const today = new Date();

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
const [row] = await db.select().from(resources).where(eq(resources.id, ID));
console.log('BEFORE (for restoring by hand if ever needed):');
console.log(JSON.stringify(row ?? null));
console.log('');

if (!row || row.name !== NAME) console.log(`STOPPED, nothing changed: #${ID} is not "${NAME}"`);
else if (!row.isActive) console.log(`STOPPED, nothing changed: #${ID} is already archived`);
else if (!apply) console.log(`ARCHIVE #${ID} "${row.name}"\nDry run only. Re-run with --apply to make this change.`);
else {
  const note = `Archived ${today.toISOString().slice(0, 10)} at Melissa's direction: court-ordered batterer program list, not a fit for the survivor-focused Domestic Violence / IPV category (${ACTOR}).`;
  await db
    .update(resources)
    .set({
      isActive: false,
      internalNotes: [row.internalNotes, note].filter(Boolean).join('\n'),
      updatedBy: ACTOR,
      updatedAt: today,
    })
    .where(eq(resources.id, ID));
  console.log(`Done: #${ID} archived.`);
}
client.close();
