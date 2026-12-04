/**
 * One-off data fix (2026-12-04): Melissa spotted "Cross-reference: In-home Help tab for full detail;
 * summary row here for disability audience." on the public IHSS listing. Notes are shown to the
 * public, and about 200 listings still end with a cross-reference left over from the spreadsheet.
 * This takes those out using cleanNotes() (strict: only cross-references to tabs, categories or
 * rows). A note that was only a cross-reference becomes empty.
 * Prints every listing's notes before and after, as a backup, then lists notes that still read as
 * written for staff, for a hand rewrite (nothing in that list is changed).
 *   npm run data -- scripts/data/fixes-2026-12-04b.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-04b.mts --apply    # make the change
 */
import { eq, isNotNull } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources } from '../../src/server/db/schema';
import { cleanNotes, STILL_INTERNAL } from './clean-notes';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: fixes-2026-12-04b';

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const rows = await db
  .select({
    id: resources.id,
    name: resources.name,
    notes: resources.notes,
    isActive: resources.isActive,
  })
  .from(resources)
  .where(isNotNull(resources.notes));
const changes = rows
  .map((r) => ({ ...r, after: cleanNotes(r.notes!) }))
  .filter((r) => r.after !== r.notes!.trim());

for (const c of changes) {
  console.log(`#${c.id} ${c.name}${c.isActive ? '' : ' (archived)'}`);
  console.log(`  BEFORE: ${JSON.stringify(c.notes)}`);
  console.log(`  AFTER:  ${JSON.stringify(c.after || null)}`);
}
const review = rows
  .filter((r) => r.isActive)
  .map((r) => ({ ...r, text: changes.find((c) => c.id === r.id)?.after ?? r.notes! }))
  .filter((r) => STILL_INTERNAL.test(r.text));
console.log(
  `\nSTILL READS AS WRITTEN FOR STAFF (active listings, not changed here): ${review.length}`,
);
for (const r of review) console.log(`  #${r.id} ${r.name} :: ${r.text.match(STILL_INTERNAL)![0]}`);

console.log(
  `\nCLEAN notes on ${changes.length} of ${rows.length} listings with notes (${changes.filter((c) => !c.after).length} become empty)`,
);
if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}

const now = new Date();
await db.transaction(async (tx) => {
  for (const c of changes) {
    await tx
      .update(resources)
      .set({ notes: c.after || null, updatedBy: ACTOR, updatedAt: now })
      .where(eq(resources.id, c.id));
  }
});
console.log(`\nDone: cleaned ${changes.length} listings.`);
client.close();
