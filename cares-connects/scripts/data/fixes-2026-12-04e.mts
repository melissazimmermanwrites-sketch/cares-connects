/**
 * One-off data fix (2026-12-04), approved by Melissa:
 *   1. WEAVE's safehouse was listed twice. #477 "WEAVE, Inc. (Emergency Safehouse & Transitional
 *      Housing)" is archived with merged_into 476, so its old address 301s to #476 "WEAVE, Inc. (DV
 *      Safehouse & Survivor Housing)". #476 gains #477's counties and tags, but NOT its Domestic
 *      Violence / IPV category: that category keeps a single WEAVE listing (#474, the main one).
 *   2. Alchemist CDC #44 (Microenterprise Academy and kitchen incubator) is business training, not
 *      a food resource: remove Food, keep Small Business, add Job Assistance.
 * Nothing is deleted. Stops without changes if a listing isn't as expected.
 *   npm run data -- scripts/data/fixes-2026-12-04e.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-04e.mts --apply    # make the change
 */
import { and, eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: fixes-2026-12-04e';
const today = new Date();
const KEEP = { id: 476, name: 'WEAVE, Inc. (DV Safehouse & Survivor Housing)' };
const ARCHIVE = { id: 477, name: 'WEAVE, Inc. (Emergency Safehouse & Transitional Housing)' };
const ALCHEMIST = { id: 44, name: 'Alchemist Community Development Corporation (Alchemist Kitchen and Microenterprise Academy)' };
const SKIP_CATEGORY = 'Domestic Violence / IPV';

const ids = [KEEP.id, ARCHIVE.id, ALCHEMIST.id];
const rows = await db.select().from(resources).where(inArray(resources.id, ids));
const byId = new Map(rows.map((r) => [r.id, r]));
const allCats = await db.select().from(categories);
const catByName = new Map(allCats.map((c) => [c.name, c]));
const catRows = await db
  .select({ resourceId: resourceCategories.resourceId, id: categories.id, name: categories.name })
  .from(resourceCategories)
  .innerJoin(categories, eq(categories.id, resourceCategories.categoryId))
  .where(inArray(resourceCategories.resourceId, ids));
const countyRows = await db.select().from(resourceCounties).where(inArray(resourceCounties.resourceId, ids));
const tagRows = await db
  .select({ resourceId: resourceTags.resourceId, id: tags.id, name: tags.name, position: resourceTags.position })
  .from(resourceTags)
  .innerJoin(tags, eq(tags.id, resourceTags.tagId))
  .where(inArray(resourceTags.resourceId, ids));

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
console.log('BEFORE (for restoring by hand if ever needed):');
console.log(JSON.stringify({ resources: rows, catRows, countyRows, tagRows }));
console.log('');

const problems: string[] = [];
for (const want of [KEEP, ARCHIVE, ALCHEMIST]) {
  const r = byId.get(want.id);
  if (!r) problems.push(`#${want.id} missing`);
  else if (r.name !== want.name) problems.push(`#${want.id} is "${r.name}"`);
  else if (!r.isActive) problems.push(`#${want.id} is already archived`);
}
const food = catByName.get('Food');
const jobs = catByName.get('Job Assistance');
if (!food || !jobs) problems.push('Food or Job Assistance category not found');

const catsOf = (id: number) => catRows.filter((c) => c.resourceId === id);
const keepCatIds = new Set(catsOf(KEEP.id).map((c) => c.id));
const addCats = catsOf(ARCHIVE.id).filter((c) => !keepCatIds.has(c.id) && c.name !== SKIP_CATEGORY);
const keepCounties = new Set(countyRows.filter((c) => c.resourceId === KEEP.id).map((c) => c.countyId));
const addCounties = [...new Set(countyRows.filter((c) => c.resourceId === ARCHIVE.id && !keepCounties.has(c.countyId)).map((c) => c.countyId))];
const keepTagIds = new Set(tagRows.filter((t) => t.resourceId === KEEP.id).map((t) => t.id));
const addTags = tagRows
  .filter((t) => t.resourceId === ARCHIVE.id && !keepTagIds.has(t.id))
  .sort((a, b) => a.position - b.position);
const alchemistCats = catsOf(ALCHEMIST.id);

console.log(`MERGE #${ARCHIVE.id} into #${KEEP.id} (old address 301s to #${KEEP.id})`);
console.log(`  #${KEEP.id} categories now: ${catsOf(KEEP.id).map((c) => c.name).join('; ')}`);
console.log(`  #${ARCHIVE.id} categories:     ${catsOf(ARCHIVE.id).map((c) => c.name).join('; ')} (not carried: ${SKIP_CATEGORY})`);
console.log(`  + categories: ${addCats.map((c) => c.name).join('; ') || 'none'}; + counties: ${addCounties.length}; + tags: ${addTags.map((t) => t.name).join('; ') || 'none'}`);
console.log(`  #${ARCHIVE.id} services (not copied): ${byId.get(ARCHIVE.id)?.services}\n`);
console.log(`ALCHEMIST #${ALCHEMIST.id}`);
console.log(`  categories now:   ${alchemistCats.map((c) => c.name).join('; ')}`);
console.log(`  categories after: ${[...alchemistCats.filter((c) => c.name !== 'Food').map((c) => c.name), ...(alchemistCats.some((c) => c.name === 'Job Assistance') ? [] : ['Job Assistance'])].join('; ')}\n`);

if (problems.length) {
  console.log(`STOPPED, nothing changed:\n  ${problems.join('\n  ')}`);
} else if (!apply) {
  console.log('Dry run only. Re-run with --apply to make these changes.');
} else {
  await db.transaction(async (tx) => {
    if (addCats.length)
      await tx.insert(resourceCategories).values(addCats.map((c) => ({ resourceId: KEEP.id, categoryId: c.id }))).onConflictDoNothing();
    if (addCounties.length)
      await tx.insert(resourceCounties).values(addCounties.map((countyId) => ({ resourceId: KEEP.id, countyId }))).onConflictDoNothing();
    if (addTags.length) {
      const start = tagRows.filter((t) => t.resourceId === KEEP.id).reduce((m, t) => Math.max(m, t.position + 1), 0);
      await tx
        .insert(resourceTags)
        .values(addTags.map((t, n) => ({ resourceId: KEEP.id, tagId: t.id, position: start + n })))
        .onConflictDoNothing();
    }
    await tx
      .update(resources)
      .set({ isActive: false, mergedInto: KEEP.id, duplicateGroup: null, updatedBy: ACTOR, updatedAt: today })
      .where(eq(resources.id, ARCHIVE.id));
    const keep = byId.get(KEEP.id)!;
    await tx
      .update(resources)
      .set({
        internalNotes: [keep.internalNotes, `Merged duplicate #${ARCHIVE.id} into this listing on ${today.toISOString().slice(0, 10)} (${ACTOR}).`].filter(Boolean).join('\n'),
        duplicateGroup: null,
        updatedBy: ACTOR,
        updatedAt: today,
      })
      .where(eq(resources.id, KEEP.id));

    await tx.delete(resourceCategories).where(and(eq(resourceCategories.resourceId, ALCHEMIST.id), eq(resourceCategories.categoryId, food!.id)));
    await tx.insert(resourceCategories).values({ resourceId: ALCHEMIST.id, categoryId: jobs!.id }).onConflictDoNothing();
    const alc = byId.get(ALCHEMIST.id)!;
    await tx
      .update(resources)
      .set({
        internalNotes: [alc.internalNotes, `Categories changed ${today.toISOString().slice(0, 10)}: removed Food, added Job Assistance (business training, not a food resource) (${ACTOR}).`].filter(Boolean).join('\n'),
        updatedBy: ACTOR,
        updatedAt: today,
      })
      .where(eq(resources.id, ALCHEMIST.id));
  });
  console.log(`Done: #${ARCHIVE.id} merged into #${KEEP.id}; #${ALCHEMIST.id} moved from Food to Job Assistance.`);
}
client.close();
