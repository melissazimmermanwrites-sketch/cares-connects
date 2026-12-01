/**
 * One-off data fixes (2026-12-01), from the "Needs Verification listings: findings" doc and the
 * Phase 1 page review. Nothing is deleted: duplicates and closed programs are ARCHIVED (hidden
 * from the site, kept in the admin archive, restorable).
 *
 *  1. CalFresh: drop the leftover spreadsheet wording "Listed in this Financial tab".
 *  2. Archive the "Immigration Legal Services Providers (summary row)" note.
 *  3. Archive A Community For Peace (closed).
 *  4. Merge duplicate pairs: keep one, give it the other's categories and tags, archive the other.
 *     Consulate of Mexico, Whole Person Learning, Sacramento Food Bank diaper bank,
 *     City of Refuge, Salvation Army Sacramento Metro.
 *  5. Remove the Food category from listings that aren't food help (their other categories stay):
 *     Her Health First, NorCal Resist, Mission Oaks, Mutual Assistance Network.
 *
 * Every listing is checked by id AND name first; any mismatch stops the run before anything
 * changes. Dry run by default; prints the before state as JSON so it can be restored by hand.
 *   npm run data -- scripts/data/fixes-2026-12-01.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-01.mts --apply    # make the changes
 */
import { and, eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, resourceCategories, resources, resourceTags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: fixes-2026-12-01';
const today = new Date();

/** id → the start of the name it must have. */
const EXPECT: Record<number, string> = {
  575: 'CalFresh',
  680: 'Immigration Legal Services Providers (summary row',
  532: 'A Community For Peace',
  623: 'Consulate General of Mexico in Sacramento',
  624: 'Consulate General of Mexico in Sacramento (Legal Assistance',
  991: 'Whole Person Learning (HOPE',
  992: 'Whole Person Learning, Inc. (HOPE',
  859: 'Sacramento Food Bank & Family Services (Diaper Bank)',
  861: 'Sacramento Food Bank & Family Services (Sacramento Diaper Bank)',
  607: 'City of Refuge Sacramento',
  608: 'City of Refuge Sacramento (Refuge Housing)',
  948: 'The Salvation Army of Sacramento Metro',
  949: 'The Salvation Army of Sacramento Metro (Utility',
  671: 'Her Health First',
  754: 'NorCal Resist',
  732: 'Mission Oaks Recreation',
  734: 'Mutual Assistance Network',
};

const CALFRESH_OLD =
  'Listed in this Financial tab as a core income support for household budgets: applying for CalFresh alongside cash aid often frees cash for rent and utilities.';
const CALFRESH_NEW = 'Applying for CalFresh alongside cash aid often frees cash for rent and utilities.';

const ARCHIVE_ONLY = [680, 532];
/** [keep, archive, categories NOT to carry over]. City of Refuge and the Salvation Army copy were
 *  only in Food by mistake, so Food stays behind. */
const MERGES: [number, number, string[]][] = [
  [624, 623, []],
  [992, 991, []],
  [861, 859, []],
  [608, 607, ['food']],
  [949, 948, ['food']],
];
const REMOVE_FOOD = [671, 754, 732, 734];

function fail(msg: string): never {
  console.error(`STOPPED, nothing changed: ${msg}`);
  client.close();
  process.exit(1);
}

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const ids = Object.keys(EXPECT).map(Number);
const rows = await db.select().from(resources).where(inArray(resources.id, ids));
for (const id of ids) {
  const row = rows.find((r) => r.id === id);
  if (!row) fail(`listing #${id} not found`);
  if (!row.name.startsWith(EXPECT[id])) fail(`listing #${id} is "${row.name}", expected "${EXPECT[id]}…"`);
  if (!row.isActive) fail(`listing #${id} "${row.name}" is already archived`);
}
const calfresh = rows.find((r) => r.id === 575)!;
if (!(calfresh.services ?? '').includes(CALFRESH_OLD)) fail('CalFresh wording to replace was not found (already fixed?)');

const [food] = await db.select().from(categories).where(eq(categories.slug, 'food'));
if (!food) fail('Food category missing');

const catLinks = await db.select().from(resourceCategories).where(inArray(resourceCategories.resourceId, ids));
const tagLinks = await db.select().from(resourceTags).where(inArray(resourceTags.resourceId, ids));
console.log('BEFORE (for restoring by hand if ever needed):');
console.log(JSON.stringify({ resources: rows, catLinks, tagLinks }));
console.log('');

const name = (id: number) => rows.find((r) => r.id === id)!.name;
console.log(`1. CalFresh #575: replace "${CALFRESH_OLD.slice(0, 40)}…" with "${CALFRESH_NEW}"`);
for (const id of ARCHIVE_ONLY) console.log(`2-3. ARCHIVE #${id} "${name(id)}"`);
const allCats = await db.select().from(categories);
const mergePlan = MERGES.map(([keep, drop, skip]) => {
  const skipIds = new Set(allCats.filter((c) => skip.includes(c.slug)).map((c) => c.id));
  const keepCats = new Set([...catLinks.filter((l) => l.resourceId === keep).map((l) => l.categoryId), ...skipIds]);
  const addCats = catLinks.filter((l) => l.resourceId === drop && !keepCats.has(l.categoryId)).map((l) => l.categoryId);
  const keepTags = new Set(tagLinks.filter((l) => l.resourceId === keep).map((l) => l.tagId));
  const nextPos = Math.max(-1, ...tagLinks.filter((l) => l.resourceId === keep).map((l) => l.position)) + 1;
  const addTags = tagLinks
    .filter((l) => l.resourceId === drop && !keepTags.has(l.tagId))
    .sort((a, b) => a.position - b.position)
    .map((l, i) => ({ tagId: l.tagId, position: nextPos + i }));
  console.log(`4. MERGE #${drop} "${name(drop)}" into #${keep} "${name(keep)}": +${addCats.length} categories, +${addTags.length} tags; archive #${drop}`);
  return { keep, drop, addCats, addTags };
});
for (const id of REMOVE_FOOD) {
  const has = catLinks.some((l) => l.resourceId === id && l.categoryId === food.id);
  const others = catLinks.filter((l) => l.resourceId === id && l.categoryId !== food.id).length;
  if (has && others === 0) fail(`#${id} "${name(id)}" has no category besides Food`);
  console.log(`5. REMOVE Food from #${id} "${name(id)}"${has ? '' : ' (already not in Food)'}; ${others} other categories stay`);
}

if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}

await db.transaction(async (tx) => {
  await tx
    .update(resources)
    .set({ services: (calfresh.services ?? '').replace(CALFRESH_OLD, CALFRESH_NEW), updatedBy: ACTOR, updatedAt: today })
    .where(eq(resources.id, 575));
  for (const m of mergePlan) {
    if (m.addCats.length) await tx.insert(resourceCategories).values(m.addCats.map((categoryId) => ({ resourceId: m.keep, categoryId })));
    if (m.addTags.length) await tx.insert(resourceTags).values(m.addTags.map((t) => ({ resourceId: m.keep, ...t })));
    await tx.update(resources).set({ updatedBy: ACTOR, updatedAt: today }).where(eq(resources.id, m.keep));
  }
  await tx
    .update(resources)
    .set({ isActive: false, updatedBy: ACTOR, updatedAt: today })
    .where(inArray(resources.id, [...ARCHIVE_ONLY, ...mergePlan.map((m) => m.drop)]));
  await tx
    .delete(resourceCategories)
    .where(and(inArray(resourceCategories.resourceId, REMOVE_FOOD), eq(resourceCategories.categoryId, food.id)));
  await tx.update(resources).set({ updatedBy: ACTOR, updatedAt: today }).where(inArray(resources.id, REMOVE_FOOD));
});

console.log('\nDone.');
client.close();
