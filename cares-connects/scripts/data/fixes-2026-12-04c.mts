/**
 * One-off data fix (2026-12-04), approved in principle by Melissa the same day ("we want front
 * facing content to be user friendly and SEO/AIO friendly"); apply only after she reviews the
 * before/after list. For each listing in notes-rewrite-2026-12-04.json:
 *  - notes (public "Good to know") becomes the rewritten public text (or empty),
 *  - the staff-only remarks move to internal_notes (added after any internal notes already there).
 * A listing is skipped, and reported, if its notes changed since the export (someone edited it).
 * Prints every before/after first, as a backup.
 *   npm run data -- scripts/data/fixes-2026-12-04c.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-04c.mts --apply    # make the change
 */
import { readFileSync } from 'node:fs';
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: fixes-2026-12-04c';

interface Rewrite {
  id: number;
  name: string;
  before: string;
  public: string | null;
  internal: string | null;
}
const REWRITES = JSON.parse(
  readFileSync(new URL('./notes-rewrite-2026-12-04.json', import.meta.url), 'utf8'),
) as Rewrite[];

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const current = await db
  .select({
    id: resources.id,
    name: resources.name,
    notes: resources.notes,
    internalNotes: resources.internalNotes,
  })
  .from(resources)
  .where(
    inArray(
      resources.id,
      REWRITES.map((r) => r.id),
    ),
  );
const byId = new Map(current.map((r) => [r.id, r]));

const plan: { id: number; notes: string | null; internalNotes: string | null }[] = [];
const skipped: string[] = [];
for (const r of REWRITES) {
  const now = byId.get(r.id);
  if (!now) {
    skipped.push(`#${r.id} ${r.name}: not found`);
    continue;
  }
  if (now.name !== r.name || (now.notes ?? '') !== r.before) {
    skipped.push(`#${r.id} ${r.name}: changed since the export`);
    continue;
  }
  const internalNotes = [now.internalNotes, r.internal].filter(Boolean).join('\n') || null;
  plan.push({ id: r.id, notes: r.public, internalNotes });
  console.log(`#${r.id} ${r.name}`);
  console.log(`  BEFORE:   ${JSON.stringify(r.before)}`);
  console.log(`  PUBLIC:   ${JSON.stringify(r.public)}`);
  console.log(`  INTERNAL: ${JSON.stringify(internalNotes)}`);
}

console.log(`\nREWRITE ${plan.length} listings; SKIP ${skipped.length}`);
for (const s of skipped) console.log(`  SKIPPED ${s}`);
if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
} else {
  const at = new Date();
  await db.transaction(async (tx) => {
    for (const p of plan) {
      await tx
        .update(resources)
        .set({ notes: p.notes, internalNotes: p.internalNotes, updatedBy: ACTOR, updatedAt: at })
        .where(eq(resources.id, p.id));
    }
  });
  console.log(`\nDone: rewrote ${plan.length} listings.`);
}
// No process.exit(): it can cut off output still being written to the log.
client.close();
