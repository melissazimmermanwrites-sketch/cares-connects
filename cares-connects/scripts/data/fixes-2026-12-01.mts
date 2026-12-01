/**
 * One-off data fixes (2026-12-01), from the "Needs Verification listings: findings" doc and the
 * Phase 1 page review. Nothing is deleted: duplicates and closed programs are ARCHIVED (hidden
 * from the site, kept in the admin archive, restorable).
 *
 *  1. CalFresh: drop the leftover spreadsheet wording "Listed in this Financial tab".
 *  2. Archive the "Immigration Legal Services Providers (summary row)" note.
 *  3. (A Community For Peace moved to fixes-2026-12-01b, approved and run separately.)
 *  4. Merge duplicate pairs: keep one, give it the other's categories and tags, archive the other.
 *     Consulate of Mexico, Whole Person Learning, Sacramento Food Bank diaper bank,
 *     City of Refuge, Salvation Army Sacramento Metro.
 *  5. Remove the Food category from listings that aren't food help (their other categories stay):
 *     Her Health First, NorCal Resist, Mission Oaks, Mutual Assistance Network.
 *
 * Every listing is found by its exact full name and must be the only active listing with that
 * name; anything else stops the run before anything changes. Dry run by default; prints the before state as JSON so it can be restored by hand.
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

/** Each listing by its exact full name; ids differ between copies of the database. */
const NAMES = {
  calfresh: "CalFresh (administered by Placer County HHSA and Sacramento County DHA)",
  summaryRow: "Immigration Legal Services Providers (summary row: see Undocumented Resources tab)",
  consulate: "Consulate General of Mexico in Sacramento",
  consulateLegal: "Consulate General of Mexico in Sacramento (Legal Assistance and Protection Department)",
  wplHope: "Whole Person Learning (HOPE, Housing Opportunities Providing Experience)",
  wplHopeInc: "Whole Person Learning, Inc. (HOPE Transitional Housing for Youth)",
  sfbDiaper: "Sacramento Food Bank & Family Services (Diaper Bank)",
  sfbSacDiaper: "Sacramento Food Bank & Family Services (Sacramento Diaper Bank)",
  refuge: "City of Refuge Sacramento",
  refugeHousing: "City of Refuge Sacramento (Refuge Housing)",
  salvation: "The Salvation Army of Sacramento Metro",
  salvationUtility: "The Salvation Army of Sacramento Metro (Utility and Rental Assistance)",
  herHealth: "Her Health First (Black Mothers United)",
  norcal: "NorCal Resist",
  missionOaks: "Mission Oaks Recreation and Park District (Adult and Senior Programs)",
  mutualAssistance: "Mutual Assistance Network",
} as const;
type Key = keyof typeof NAMES;

const CALFRESH_OLD =
  'Listed in this Financial tab as a core income support for household budgets: applying for CalFresh alongside cash aid often frees cash for rent and utilities.';
const CALFRESH_NEW = 'Applying for CalFresh alongside cash aid often frees cash for rent and utilities.';

const ARCHIVE_ONLY: Key[] = ['summaryRow'];
/** [keep, archive, categories NOT to carry over]. City of Refuge and the Salvation Army copy were
 *  only in Food by mistake, so Food stays behind. */
const MERGES: [Key, Key, string[]][] = [
  ['consulateLegal', 'consulate', []],
  ['wplHopeInc', 'wplHope', []],
  ['sfbSacDiaper', 'sfbDiaper', []],
  ['refugeHousing', 'refuge', ['food']],
  ['salvationUtility', 'salvation', ['food']],
];
const REMOVE_FOOD_KEYS: Key[] = ['herHealth', 'norcal', 'missionOaks', 'mutualAssistance'];

function fail(msg: string): never {
  console.error(`STOPPED, nothing changed: ${msg}`);
  client.close();
  process.exit(1);
}

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const rows = await db
  .select()
  .from(resources)
  .where(and(eq(resources.isActive, true), inArray(resources.name, Object.values(NAMES))));
const idOf = {} as Record<Key, number>;
for (const key of Object.keys(NAMES) as Key[]) {
  const matches = rows.filter((r) => r.name === NAMES[key]);
  if (matches.length !== 1) fail(`expected one active listing named "${NAMES[key]}", found ${matches.length}`);
  idOf[key] = matches[0].id;
}
const ids = Object.values(idOf);
const calfresh = rows.find((r) => r.id === idOf.calfresh)!;
if (!(calfresh.services ?? '').includes(CALFRESH_OLD)) fail('CalFresh wording to replace was not found (already fixed?)');
const REMOVE_FOOD = REMOVE_FOOD_KEYS.map((k) => idOf[k]);

const [food] = await db.select().from(categories).where(eq(categories.slug, 'food'));
if (!food) fail('Food category missing');

const catLinks = await db.select().from(resourceCategories).where(inArray(resourceCategories.resourceId, ids));
const tagLinks = await db.select().from(resourceTags).where(inArray(resourceTags.resourceId, ids));
console.log('BEFORE (for restoring by hand if ever needed):');
console.log(JSON.stringify({ resources: rows, catLinks, tagLinks }));
console.log('');

const name = (id: number) => rows.find((r) => r.id === id)!.name;
console.log(`1. CalFresh #${idOf.calfresh}: replace "${CALFRESH_OLD.slice(0, 40)}…" with "${CALFRESH_NEW}"`);
for (const key of ARCHIVE_ONLY) console.log(`2-3. ARCHIVE #${idOf[key]} "${name(idOf[key])}"`);
const allCats = await db.select().from(categories);
const mergePlan = MERGES.map(([keepKey, dropKey, skip]) => {
  const keep = idOf[keepKey];
  const drop = idOf[dropKey];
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
    .where(eq(resources.id, idOf.calfresh));
  for (const m of mergePlan) {
    if (m.addCats.length) await tx.insert(resourceCategories).values(m.addCats.map((categoryId) => ({ resourceId: m.keep, categoryId })));
    if (m.addTags.length) await tx.insert(resourceTags).values(m.addTags.map((t) => ({ resourceId: m.keep, ...t })));
    await tx.update(resources).set({ updatedBy: ACTOR, updatedAt: today }).where(eq(resources.id, m.keep));
  }
  await tx
    .update(resources)
    .set({ isActive: false, updatedBy: ACTOR, updatedAt: today })
    .where(inArray(resources.id, [...ARCHIVE_ONLY.map((k) => idOf[k]), ...mergePlan.map((m) => m.drop)]));
  await tx
    .delete(resourceCategories)
    .where(and(inArray(resourceCategories.resourceId, REMOVE_FOOD), eq(resourceCategories.categoryId, food.id)));
  await tx.update(resources).set({ updatedBy: ACTOR, updatedAt: today }).where(inArray(resources.id, REMOVE_FOOD));
});

console.log('\nDone.');
client.close();
