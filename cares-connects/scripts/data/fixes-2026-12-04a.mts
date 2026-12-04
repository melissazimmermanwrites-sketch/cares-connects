/**
 * One-off data fix (2026-12-04), requested by Melissa the same day: Diamond Collective
 * (diamondcollective.org) is already listed. It should cover Sacramento and Placer counties and be
 * in Human Trafficking and, if the category exists, Survivor Resources. She also named Yolo County,
 * which the directory doesn't cover; that goes in the tags and text.
 * Active presence: Assembly District 7 named its founder 2026 Woman of the Year (March 2026) for
 * this work; its website announces the June 5, 2027 Flourishing Gala. 501(c)(3), EIN 36-5094297
 * (Candid, ruling year 2025).
 * Updates the one listing named Diamond Collective (stops if there isn't exactly one): sets the
 * details below, adds the counties, categories and tags it's missing (keeps any it has), and marks
 * it verified. Prints the listing as it was first, as a backup.
 *   npm run data -- scripts/data/fixes-2026-12-04a.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-04a.mts --apply    # make the change
 */
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import {
  categories,
  counties,
  resourceCategories,
  resourceCounties,
  resources,
  resourceTags,
  tags,
} from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: fixes-2026-12-04a';
const now = new Date();

const LISTING = {
  name: 'Diamond Collective',
  ein: '365094297',
  website: 'https://www.diamondcollective.org/',
  phone: '(916) 258-2804',
  mission:
    'Supporting survivors through restorative experiences to promote healing, joy, and dignity.',
  services:
    'A trauma-informed community offering long-term support to women who are survivors of human trafficking, and their children. Monthly restorative experiences and leisure activities, peer leadership opportunities, and a Leadership Development program. Founded in 2024 by a survivor-leader. Serves the Greater Sacramento area, including Sacramento, Placer and Yolo counties.',
  notes:
    'Not a crisis or emergency service. For immediate help, call the National Human Trafficking Hotline at 1-888-373-7888 or text 233733. Contact Diamond Collective by phone or text at (916) 258-2804 or email ashley@diamondcollective.org.',
  contactPerson: 'Ashley Faison-Maddox, Founder',
  contactEmail: 'ashley@diamondcollective.org',
};
const COUNTY_SLUGS = ['sacramento', 'placer'];
const CATEGORY_SLUGS = ['human-trafficking'];
const TAGS = [
  'human trafficking',
  'survivors',
  'survivor support',
  'women',
  'children',
  'families',
  'trauma-informed',
  'restorative experiences',
  'peer support',
  'leadership development',
  'long-term support',
  'sacramento',
  'yolo county',
];

function fail(msg: string): never {
  console.error(`STOPPED, nothing changed: ${msg}`);
  client.close();
  process.exit(1);
}

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const found = await db.select().from(resources).where(eq(resources.name, LISTING.name));
if (found.length !== 1) fail(`expected one listing named "${LISTING.name}", found ${found.length}`);
const existing = found[0];
const einOwner = await db
  .select({ id: resources.id })
  .from(resources)
  .where(eq(resources.ein, LISTING.ein));
if (einOwner.some((r) => r.id !== existing.id))
  fail(`EIN ${LISTING.ein} belongs to another listing: ${JSON.stringify(einOwner)}`);

const haveCounties = await db
  .select({ slug: counties.slug })
  .from(resourceCounties)
  .innerJoin(counties, eq(counties.id, resourceCounties.countyId))
  .where(eq(resourceCounties.resourceId, existing.id));
const haveCats = await db
  .select({ slug: categories.slug })
  .from(resourceCategories)
  .innerJoin(categories, eq(categories.id, resourceCategories.categoryId))
  .where(eq(resourceCategories.resourceId, existing.id));
const haveTags = await db
  .select({ name: tags.name, position: resourceTags.position })
  .from(resourceTags)
  .innerJoin(tags, eq(tags.id, resourceTags.tagId))
  .where(eq(resourceTags.resourceId, existing.id));
console.log(
  'BEFORE:',
  JSON.stringify({
    ...existing,
    counties: haveCounties.map((c) => c.slug),
    categories: haveCats.map((c) => c.slug),
    tags: haveTags.map((t) => t.name),
  }),
);
const similar = (
  await db.select({ id: resources.id, name: resources.name }).from(resources)
).filter((r) => /diamond/i.test(r.name) && r.id !== existing.id);
if (similar.length)
  console.log('Other listings with "Diamond" in the name:', JSON.stringify(similar));

const allCats = await db
  .select({ id: categories.id, slug: categories.slug, name: categories.name })
  .from(categories);
const survivor = allCats.find((c) => /survivor/i.test(c.name));
const catSlugs = survivor ? [...CATEGORY_SLUGS, survivor.slug] : CATEGORY_SLUGS;
const cats = allCats.filter((c) => catSlugs.includes(c.slug));
if (cats.length !== catSlugs.length)
  fail(`category missing: ${catSlugs.filter((s) => !cats.some((c) => c.slug === s))}`);
if (!survivor)
  console.log(
    'NOTE: no Survivor Resources category exists. Categories now:',
    allCats.map((c) => c.slug).join(', '),
  );

const cs = await db.select().from(counties).where(inArray(counties.slug, COUNTY_SLUGS));
if (cs.length !== COUNTY_SLUGS.length) fail('county missing');

const addCounties = cs.filter((c) => !haveCounties.some((h) => h.slug === c.slug));
const addCats = cats.filter((c) => !haveCats.some((h) => h.slug === c.slug));
const addTags = TAGS.filter((t) => !haveTags.some((h) => h.name.toLowerCase() === t.toLowerCase()));
const nextPosition = haveTags.reduce((max, t) => Math.max(max, t.position + 1), 0);
console.log(`\nUPDATE #${existing.id} "${LISTING.name}"`);
console.log(
  `  details: website, phone, EIN, mission, services, notes, contact; status ${existing.verificationStatus} -> verified`,
);
console.log(`  add counties: ${addCounties.map((c) => c.slug).join(', ') || 'none'}`);
console.log(`  add categories: ${addCats.map((c) => c.slug).join(', ') || 'none'}`);
console.log(`  add tags: ${addTags.join(', ') || 'none'}`);
if (!existing.isActive) console.log('  NOTE: listing is archived; this makes it active again');

if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}

await db.transaction(async (tx) => {
  await tx
    .update(resources)
    .set({
      ...LISTING,
      isActive: true,
      verificationStatus: 'verified',
      verifiedAt: now,
      updatedBy: ACTOR,
      updatedAt: now,
    })
    .where(eq(resources.id, existing.id));
  for (const c of addCounties)
    await tx.insert(resourceCounties).values({ resourceId: existing.id, countyId: c.id });
  for (const c of addCats)
    await tx.insert(resourceCategories).values({ resourceId: existing.id, categoryId: c.id });
  for (const [i, name] of addTags.entries()) {
    let [tag] = await tx.select().from(tags).where(eq(tags.name, name));
    if (!tag) [tag] = await tx.insert(tags).values({ name }).returning();
    await tx
      .insert(resourceTags)
      .values({ resourceId: existing.id, tagId: tag.id, position: nextPosition + i });
  }
  console.log(`updated #${existing.id} ${LISTING.name}`);
});

console.log('\nDone.');
client.close();
