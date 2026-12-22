/**
 * #505 Feeding the Foothills: add the six Placer County PantryToGo sites (Dec 22, 2026).
 * Source: 2026 Free Food Distributions calendar on feedingthefoothills.org/pantrytogo, read Dec 22,
 * 2026. The Sheridan 2027 schedule comes from Celebration Family Worship Center (#524).
 * Also adds city tags that already exist, sets verified_at, and prints Placer food listings (read only).
 *   npm run data -- scripts/data/ftf-505-2026-12-22.mts            # dry run
 *   npm run data -- scripts/data/ftf-505-2026-12-22.mts --apply    # make the change
 */
import { and, eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, counties, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: ftf-505-2026-12-22.mts';
const ID = 505;
const now = new Date();

const SERVICES = [
  'The food bank for Placer, El Dorado and Nevada counties and a Feeding America member. Runs free PantryToGo drive-thru food distributions once a month, with fresh produce, pantry staples, and household items when available. You can pick up for someone who cannot make it.',
  'Placer County sites, with the usual day in 2026:',
  'Roseville: 1st Friday, 8 to 10 AM, Denio\u2019s Market, 1401 Church St.',
  'Sheridan: 2nd Wednesday, 10 AM to noon, Celebration Family Worship Center, 5721 Tenth St.',
  'Lincoln: 3rd Friday, 8 to 10 AM, McBean Park, 65 McBean Park Dr.',
  'Rocklin: 4th Friday, 8 to 10 AM, Johnson-Springview Park, 5480 5th St.',
  'Colfax: 4th Tuesday, 10 AM to noon, Sierra Community Center, 55 School St.',
  'Foresthill: 4th Thursday, 10 AM to noon, Fire Department office, 24320 Main St.',
  'Also supplies a network of local partner food pantries and meal programs, and helps people apply for CalFresh.',
].join('\n');
const NOTES =
  'Dates move around holidays, and hours can change in summer. Check the calendar at feedingthefoothills.org/pantrytogo or call (916) 783-0481 before you go. Staff ask for basic information about you and your household. For partner pantries with their days and hours, see feedingthefoothills.org/get-food.';
const INTERNAL =
  'Dec 22 2026: six Placer PantryToGo sites added from the 2026 calendar on feedingthefoothills.org/pantrytogo (matches the flyer Melissa saw on Facebook). No 2027 calendar on the site yet, except Sheridan 2027 dates from Celebration Family Worship Center (#524). Update when the 2027 calendar is posted; Jan 1, 2027 is the 1st Friday, so the Roseville date will probably move.';
const ADD_TAGS = ['sheridan', 'lincoln', 'rocklin', 'colfax', 'foresthill'];

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
const [r] = await db.select().from(resources).where(eq(resources.id, ID));
const links = await db
  .select({ id: tags.id, name: tags.name, position: resourceTags.position })
  .from(resourceTags)
  .innerJoin(tags, eq(tags.id, resourceTags.tagId))
  .where(eq(resourceTags.resourceId, ID));
const found = await db.select().from(tags).where(inArray(tags.name, ADD_TAGS));
const toAdd = found.filter((t) => !links.some((l) => l.id === t.id));

if (!r || !r.isActive || !/^Feeding the Foothills/.test(r.name)) {
  console.log(`STOPPED, nothing changed: #${ID} is ${r?.name ?? 'missing'}`);
} else if (r.internalNotes?.includes('Dec 22 2026: six Placer')) {
  console.log('Already applied, nothing changed.');
} else {
  const set = {
    services: SERVICES,
    notes: NOTES,
    internalNotes: r.internalNotes ? `${r.internalNotes}\n${INTERNAL}` : INTERNAL,
    verifiedAt: now,
  };
  console.log('BEFORE', JSON.stringify({ ...r, tags: links.map((t) => t.name) }));
  console.log('AFTER', JSON.stringify({ ...set, addTags: toAdd.map((t) => t.name) }));
  if (apply) {
    let position = Math.max(-1, ...links.map((l) => l.position)) + 1;
    await db.transaction(async (tx) => {
      await tx.update(resources).set({ ...set, updatedBy: BY, updatedAt: now }).where(eq(resources.id, ID));
      for (const t of toAdd)
        await tx.insert(resourceTags).values({ resourceId: ID, tagId: t.id, position: position++ });
    });
  }
}
if (!apply) {
  const food = await db
    .select({ id: resources.id, name: resources.name, phone: resources.phone, address: resources.address, status: resources.verificationStatus, services: resources.services, notes: resources.notes })
    .from(resources)
    .innerJoin(resourceCategories, eq(resourceCategories.resourceId, resources.id))
    .innerJoin(categories, eq(categories.id, resourceCategories.categoryId))
    .innerJoin(resourceCounties, eq(resourceCounties.resourceId, resources.id))
    .innerJoin(counties, eq(counties.id, resourceCounties.countyId))
    .where(and(eq(categories.slug, 'food'), eq(counties.slug, 'placer'), eq(resources.isActive, true)));
  for (const f of food) console.log(`FOOD ${JSON.stringify(f)}`);
}
console.log(apply ? '\nDone.' : '\nDry run only.');
client.close();
