/**
 * One-off data fix (2026-12-01), approved by Melissa the same day (Lincoln Serves roster
 * recommendations and the Big Brothers Big Sisters service area):
 *  1. Archive: Lincoln Area Chamber of Commerce (business association), Western Placer Unified
 *     School District (its family service, The HUB, has its own listing), and the immigration
 *     "summary row" (a spreadsheet note, not an organization).
 *  2. Lincoln Lions Club: Community Services -> Medical and Dental Health (eye exams and glasses).
 *     Stays Needs Verification until there's a contact method.
 *  3. Big Brothers Big Sisters of Northern Sierra: in Placer it serves Auburn, Colfax and North
 *     Lake Tahoe (South Placer is BBBS of the Greater Sacramento Area). Stays Needs Verification:
 *     the office address conflicts between sources.
 *
 * Archived listings leave the site but stay in admin and can be restored. Each listing is found
 * by its exact name; anything unexpected stops the run before anything changes.
 *   npm run data -- scripts/data/fixes-2026-12-01d.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-01d.mts --apply    # make the changes
 */
import { and, eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, resourceCategories, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: fixes-2026-12-01d';
const today = new Date();

const ARCHIVE = [
  'Lincoln Area Chamber of Commerce',
  'Western Placer Unified School District',
  'Immigration Legal Services Providers (summary row: see Undocumented Resources tab)',
];
const LIONS = 'Lincoln Lions Club';
const BBBS = 'Big Brothers Big Sisters of Northern Sierra';

const BBBS_OLD = 'Serves El Dorado, Nevada, and eastern Placer counties, including Truckee and North Lake Tahoe areas.';
const BBBS_NEW =
  'Serves El Dorado and Nevada counties and, in Placer County, Auburn, Colfax and North Lake Tahoe. South Placer (Roseville, Rocklin, Lincoln) is served by Big Brothers Big Sisters of the Greater Sacramento Area.';
const BBBS_NOTE =
  ' Placer service area (Auburn, Colfax, North Lake Tahoe) confirmed on its Big Day of Giving profile 2026-12-01. Office address conflicts between sources (Cameron Park here; 535 Main St., Placerville on Big Day of Giving and the El Dorado Hills Chamber): confirm before verifying.';

function fail(msg: string): never {
  console.error(`STOPPED, nothing changed: ${msg}`);
  client.close();
  process.exit(1);
}

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const rows = await db
  .select()
  .from(resources)
  .where(and(eq(resources.isActive, true), inArray(resources.name, [...ARCHIVE, LIONS, BBBS])));
const byName = (name: string) => {
  const found = rows.filter((r) => r.name === name);
  if (found.length !== 1) fail(`expected one active listing named "${name}", found ${found.length}`);
  return found[0];
};
const archive = ARCHIVE.map(byName);
const lions = byName(LIONS);
const bbbs = byName(BBBS);
if (!(bbbs.services ?? '').includes(BBBS_OLD)) fail('BBBS service-area text to replace was not found (already fixed?)');

const cats = await db.select().from(categories).where(inArray(categories.slug, ['community-services', 'medical-and-dental-health']));
const community = cats.find((c) => c.slug === 'community-services') ?? fail('community-services category missing');
const medical = cats.find((c) => c.slug === 'medical-and-dental-health') ?? fail('medical-and-dental-health category missing');
const lionsCats = await db.select().from(resourceCategories).where(eq(resourceCategories.resourceId, lions.id));
const bbbsTags = await db.select().from(resourceTags).where(eq(resourceTags.resourceId, bbbs.id));
const [auburnTag] = await db.select().from(tags).where(eq(tags.name, 'auburn'));

console.log('BEFORE (for restoring by hand if ever needed):');
console.log(JSON.stringify({ resources: rows, lionsCats, bbbsTags }));
console.log('');
for (const r of archive) console.log(`ARCHIVE #${r.id} "${r.name}"`);
console.log(`RECATEGORIZE #${lions.id} "${lions.name}": Community Services -> Medical and Dental Health`);
console.log(`UPDATE #${bbbs.id} "${bbbs.name}": Placer service area -> Auburn, Colfax, North Lake Tahoe; add tag "auburn"`);

if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}

await db.transaction(async (tx) => {
  await tx
    .update(resources)
    .set({ isActive: false, updatedBy: ACTOR, updatedAt: today })
    .where(inArray(resources.id, archive.map((r) => r.id)));

  await tx
    .delete(resourceCategories)
    .where(and(eq(resourceCategories.resourceId, lions.id), eq(resourceCategories.categoryId, community.id)));
  if (!lionsCats.some((l) => l.categoryId === medical.id)) {
    await tx.insert(resourceCategories).values({ resourceId: lions.id, categoryId: medical.id });
  }
  await tx.update(resources).set({ updatedBy: ACTOR, updatedAt: today }).where(eq(resources.id, lions.id));

  await tx
    .update(resources)
    .set({
      services: (bbbs.services ?? '').replace(BBBS_OLD, BBBS_NEW),
      notes: `${bbbs.notes ?? ''}${BBBS_NOTE}`.trim(),
      updatedBy: ACTOR,
      updatedAt: today,
    })
    .where(eq(resources.id, bbbs.id));
  const tag = auburnTag ?? (await tx.insert(tags).values({ name: 'auburn' }).returning())[0];
  if (!bbbsTags.some((l) => l.tagId === tag.id)) {
    const position = Math.max(-1, ...bbbsTags.map((l) => l.position)) + 1;
    await tx.insert(resourceTags).values({ resourceId: bbbs.id, tagId: tag.id, position });
  }
});

console.log('\nDone.');
client.close();
