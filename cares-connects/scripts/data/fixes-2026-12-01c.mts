/**
 * One-off data fix (2026-12-01), approved by Melissa the same day ("fix the duplicate issues,
 * including the Granite Wellness issue"):
 *  1. Merge five duplicate pairs: keep one, give it the other's categories and tags, archive the
 *     other. Consulate of Mexico, Whole Person Learning, Sacramento Food Bank diaper bank,
 *     City of Refuge, Salvation Army Sacramento Metro. Food doesn't carry over for the last two.
 *  2. Granite Wellness Centers (organization listing): its Auburn and Lincoln offices moved to
 *     Roseville (granitewellness.org/locations, checked 2026-12-01). Point it to the Roseville office.
 *
 * Archived listings leave the site but stay in admin and can be restored. Each listing is found
 * by its exact name; anything unexpected stops the run before anything changes.
 *   npm run data -- scripts/data/fixes-2026-12-01c.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-01c.mts --apply    # make the changes
 */
import { and, eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, resourceCategories, resources, resourceTags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: fixes-2026-12-01c';
const today = new Date();

const NAMES = {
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
  granite: "Granite Wellness Centers (formerly Community Recovery Resources, CoRR)",
} as const;
type Key = keyof typeof NAMES;

/** [keep, archive, categories NOT to carry over]. City of Refuge and the Salvation Army copy were
 *  only in Food by mistake, so Food stays behind. */
const MERGES: [Key, Key, string[]][] = [
  ['consulateLegal', 'consulate', []],
  ['wplHopeInc', 'wplHope', []],
  ['sfbSacDiaper', 'sfbDiaper', []],
  ['refugeHousing', 'refuge', ['food']],
  ['salvationUtility', 'salvation', ['food']],
];

const GRANITE_OLD_PLACER =
  'Placer County campuses in Auburn (12183 Locksley Ln, (530) 885-1961), Roseville ((916) 782-3737) and Lincoln ((916) 434-8927); Grass Valley campus (530) 273-9541.';
const GRANITE_NEW_PLACER =
  'Placer County office: Roseville Outpatient, 406 Sunrise Avenue, Suite 100, Roseville ((916) 782-3737); the Auburn and Lincoln offices have moved to Roseville. Grass Valley campus (residential treatment and detox): (530) 273-9541. Toll-free: 1-855-467-3496.';
const GRANITE_NOTES =
  'Main Placer intake: Roseville Outpatient, 406 Sunrise Avenue, Suite 100, Roseville 95661 (Auburn and Lincoln offices moved to Roseville per granitewellness.org/locations, checked 2026-12-01; formerly 12183 Locksley Ln, Auburn, (530) 885-1961). Primary contracted SUD provider for Placer County. CASTLE transitional/sober living program name could not be confirmed on the current website; recovery residences are confirmed. Also serves Nevada County (HQ Grass Valley). Teen program listed separately: Granite Wellness Centers (Full Circle Adolescent Program).';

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
const granite = rows.find((r) => r.id === idOf.granite)!;
if (!(granite.services ?? '').includes(GRANITE_OLD_PLACER)) fail('Granite Wellness office text to replace was not found (already fixed?)');

const catLinks = await db.select().from(resourceCategories).where(inArray(resourceCategories.resourceId, ids));
const tagLinks = await db.select().from(resourceTags).where(inArray(resourceTags.resourceId, ids));
console.log('BEFORE (for restoring by hand if ever needed):');
console.log(JSON.stringify({ resources: rows, catLinks, tagLinks }));
console.log('');

const name = (id: number) => rows.find((r) => r.id === id)!.name;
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
  console.log(`MERGE #${drop} "${name(drop)}" into #${keep} "${name(keep)}": +${addCats.length} categories, +${addTags.length} tags; archive #${drop}`);
  return { keep, drop, addCats, addTags };
});
console.log(`UPDATE #${granite.id} "${granite.name}": phone ${granite.phone} -> (916) 782-3737; address -> 406 Sunrise Avenue, Suite 100, Roseville, CA 95661`);

if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}

await db.transaction(async (tx) => {
  for (const m of mergePlan) {
    if (m.addCats.length) await tx.insert(resourceCategories).values(m.addCats.map((categoryId) => ({ resourceId: m.keep, categoryId })));
    if (m.addTags.length) await tx.insert(resourceTags).values(m.addTags.map((t) => ({ resourceId: m.keep, ...t })));
    await tx.update(resources).set({ updatedBy: ACTOR, updatedAt: today }).where(eq(resources.id, m.keep));
  }
  await tx
    .update(resources)
    .set({ isActive: false, updatedBy: ACTOR, updatedAt: today })
    .where(inArray(resources.id, mergePlan.map((m) => m.drop)));
  await tx
    .update(resources)
    .set({
      phone: '(916) 782-3737',
      address: '406 Sunrise Avenue, Suite 100, Roseville, CA 95661',
      services: (granite.services ?? '').replace(GRANITE_OLD_PLACER, GRANITE_NEW_PLACER),
      notes: GRANITE_NOTES,
      verifiedAt: today,
      updatedBy: ACTOR,
      updatedAt: today,
    })
    .where(eq(resources.id, granite.id));
});

console.log('\nDone.');
client.close();
