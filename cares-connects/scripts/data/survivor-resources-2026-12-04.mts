/**
 * One-off data fix (2026-12-04), Melissa's direction: Survivor Resources is a broad category
 * (suicide loss, trafficking and other trauma survivors). Listings that support people after a
 * suicide loss go into Survivor Resources plus Suicide Prevention and Mental Health, and get the
 * tag "suicide loss survivors" for matching.
 *   - #50  American Foundation for Suicide Prevention (Greater Sacramento Chapter)
 *   - #65  Bereavement Network Resources of Sacramento
 *   - #150 Friends for Survival, Inc. (kept)
 * Friends for Survival was listed twice: #151 is archived with merged_into 150 (its old address
 * 301s to #150), and #150 gains #151's categories, counties and tags. #150's text stays.
 * Nothing is deleted; existing categories stay. Stops without changes if a listing isn't as expected.
 *   npm run data -- scripts/data/survivor-resources-2026-12-04.mts            # dry run
 *   npm run data -- scripts/data/survivor-resources-2026-12-04.mts --apply    # make the change
 */
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: survivor-resources-2026-12-04';
const today = new Date();
const ADD_TO = [
  { id: 50, name: /American Foundation for Suicide Prevention/ },
  { id: 65, name: /Bereavement Network Resources/ },
  { id: 150, name: /^Friends for Survival/ },
];
const MERGE = { keep: 150, archive: 151, name: /^Friends for Survival/ };
const CATEGORY_SLUGS = ['survivor-resources', 'suicide-prevention', 'mental-health'];
const TAG = 'suicide loss survivors';

const ids = [...ADD_TO.map((a) => a.id), MERGE.archive];
const rows = await db.select().from(resources).where(inArray(resources.id, ids));
const byId = new Map(rows.map((r) => [r.id, r]));
const cats = await db.select().from(categories).where(inArray(categories.slug, CATEGORY_SLUGS));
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
const [existingTag] = await db.select().from(tags).where(eq(tags.name, TAG));

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
console.log('BEFORE (for restoring by hand if ever needed):');
console.log(JSON.stringify({ resources: rows, catRows, countyRows, tagRows, existingTag: existingTag ?? null }));
console.log('');

const problems: string[] = [];
if (cats.length !== CATEGORY_SLUGS.length) problems.push(`found ${cats.length} of ${CATEGORY_SLUGS.length} categories`);
for (const a of [...ADD_TO, { id: MERGE.archive, name: MERGE.name }]) {
  const r = byId.get(a.id);
  if (!r) problems.push(`#${a.id} missing`);
  else if (!a.name.test(r.name)) problems.push(`#${a.id} is "${r.name}"`);
  else if (!r.isActive) problems.push(`#${a.id} is already archived`);
}

const catsOf = (id: number) => catRows.filter((c) => c.resourceId === id);
const tagsOf = (id: number) => tagRows.filter((t) => t.resourceId === id).sort((a, b) => a.position - b.position);

// What each kept listing gains. #150 also gains #151's categories, counties and tags.
const plan = ADD_TO.map(({ id }) => {
  const have = new Set(catsOf(id).map((c) => c.id));
  const fromArchive = id === MERGE.keep ? catsOf(MERGE.archive) : [];
  const addCats = [...new Map([...cats, ...fromArchive].filter((c) => !have.has(c.id)).map((c) => [c.id, c])).values()];
  const haveCounties = new Set(countyRows.filter((c) => c.resourceId === id).map((c) => c.countyId));
  const addCounties =
    id === MERGE.keep
      ? [...new Set(countyRows.filter((c) => c.resourceId === MERGE.archive && !haveCounties.has(c.countyId)).map((c) => c.countyId))]
      : [];
  const haveTags = new Set(tagsOf(id).map((t) => t.name));
  const mergedTags = id === MERGE.keep ? tagsOf(MERGE.archive).filter((t) => !haveTags.has(t.name)) : [];
  const addTagNames = [...new Set([...mergedTags.map((t) => t.name), ...(haveTags.has(TAG) ? [] : [TAG])])];
  return { id, addCats, addCounties, addTagNames };
});

for (const p of plan) {
  const r = byId.get(p.id);
  if (!r) continue;
  console.log(`#${p.id} ${r.name}`);
  console.log(`  categories now:   ${catsOf(p.id).map((c) => c.name).join('; ')}`);
  console.log(`  + categories:     ${p.addCats.map((c) => c.name).join('; ') || 'none'}`);
  if (p.addCounties.length) console.log(`  + counties:       ${p.addCounties.length}`);
  console.log(`  + tags:           ${p.addTagNames.join('; ') || 'none'}\n`);
}
const arch = byId.get(MERGE.archive);
if (arch) {
  console.log(`ARCHIVE #${MERGE.archive} (duplicate of #${MERGE.keep}); its old address 301s to #${MERGE.keep}.`);
  console.log(`  #${MERGE.archive} services (not copied): ${arch.services}\n`);
}

if (problems.length) {
  console.log(`STOPPED, nothing changed:\n  ${problems.join('\n  ')}`);
} else if (!apply) {
  console.log('Dry run only. Re-run with --apply to make these changes.');
} else {
  await db.transaction(async (tx) => {
    let tagId = existingTag?.id;
    if (!tagId) {
      const [t] = await tx.insert(tags).values({ name: TAG }).returning();
      tagId = t.id;
    }
    const tagIdByName = new Map(tagRows.map((t) => [t.name, t.id]));
    tagIdByName.set(TAG, tagId);
    for (const p of plan) {
      if (p.addCats.length)
        await tx.insert(resourceCategories).values(p.addCats.map((c) => ({ resourceId: p.id, categoryId: c.id }))).onConflictDoNothing();
      if (p.addCounties.length)
        await tx.insert(resourceCounties).values(p.addCounties.map((countyId) => ({ resourceId: p.id, countyId }))).onConflictDoNothing();
      if (p.addTagNames.length) {
        const start = tagsOf(p.id).reduce((m, t) => Math.max(m, t.position + 1), 0);
        await tx
          .insert(resourceTags)
          .values(p.addTagNames.map((n, i) => ({ resourceId: p.id, tagId: tagIdByName.get(n)!, position: start + i })))
          .onConflictDoNothing();
      }
      const r = byId.get(p.id)!;
      const note =
        p.id === MERGE.keep
          ? `Merged duplicate #${MERGE.archive} into this listing; added to Survivor Resources (${today.toISOString().slice(0, 10)}, ${ACTOR}).`
          : `Added to Survivor Resources for suicide loss support (${today.toISOString().slice(0, 10)}, ${ACTOR}).`;
      await tx
        .update(resources)
        .set({ internalNotes: [r.internalNotes, note].filter(Boolean).join('\n'), duplicateGroup: null, updatedBy: ACTOR, updatedAt: today })
        .where(eq(resources.id, p.id));
    }
    await tx
      .update(resources)
      .set({ isActive: false, mergedInto: MERGE.keep, duplicateGroup: null, updatedBy: ACTOR, updatedAt: today })
      .where(eq(resources.id, MERGE.archive));
  });
  console.log('Done: 3 listings added to Survivor Resources; #151 archived into #150.');
}
client.close();
