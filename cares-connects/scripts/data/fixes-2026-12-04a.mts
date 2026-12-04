/**
 * One-off data fix (2026-12-04), requested by Melissa the same day: add Diamond Collective
 * (diamondcollective.org) for Sacramento and Placer counties, in Human Trafficking and, if the
 * category exists, Survivor Resources. She also named Yolo County, which the directory doesn't
 * cover; that goes in the tags and notes.
 * Active presence: Assembly District 7 named its founder 2026 Woman of the Year (March 2026) for
 * this work; its website announces the June 5, 2027 Flourishing Gala. 501(c)(3), EIN 36-5094297
 * (Candid, ruling year 2025).
 * Fails before changing anything if a listing with the same name or EIN already exists.
 *   npm run data -- scripts/data/fixes-2026-12-04a.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-04a.mts --apply    # make the change
 */
import { eq, inArray, or } from 'drizzle-orm';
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
const OPTIONAL_CATEGORY = 'survivor-resources';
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

const clash = await db
  .select({ id: resources.id, name: resources.name })
  .from(resources)
  .where(or(eq(resources.name, LISTING.name), eq(resources.ein, LISTING.ein)));
if (clash.length) fail(`already in the database: ${JSON.stringify(clash)}`);
const similar = (
  await db.select({ id: resources.id, name: resources.name }).from(resources)
).filter((r) => /diamond/i.test(r.name));
if (similar.length)
  console.log(
    'Listings with "Diamond" in the name (check these are different):',
    JSON.stringify(similar),
  );

const allCats = await db
  .select({ id: categories.id, slug: categories.slug, name: categories.name })
  .from(categories);
console.log('Categories now:', allCats.map((c) => c.slug).join(', '));
const optional = allCats.find((c) => c.slug === OPTIONAL_CATEGORY || /survivor/i.test(c.name));
const catSlugs = optional ? [...CATEGORY_SLUGS, optional.slug] : CATEGORY_SLUGS;
const cats = allCats.filter((c) => catSlugs.includes(c.slug));
if (cats.length !== catSlugs.length)
  fail(`category missing: ${catSlugs.filter((s) => !cats.some((c) => c.slug === s))}`);
if (!optional)
  console.log(
    `NOTE: no Survivor Resources category exists; listing goes in ${CATEGORY_SLUGS.join(', ')} only.`,
  );

const cs = await db.select().from(counties).where(inArray(counties.slug, COUNTY_SLUGS));
if (cs.length !== COUNTY_SLUGS.length) fail('county missing');

console.log(
  `\nADD "${LISTING.name}" (${COUNTY_SLUGS.join(' + ')}; ${cats.map((c) => c.name).join(', ')}; verified; ${TAGS.length} tags)`,
);

if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}

await db.transaction(async (tx) => {
  const [row] = await tx
    .insert(resources)
    .values({
      ...LISTING,
      verificationStatus: 'verified',
      verifiedAt: now,
      updatedBy: ACTOR,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: resources.id });
  for (const c of cs)
    await tx.insert(resourceCounties).values({ resourceId: row.id, countyId: c.id });
  for (const c of cats)
    await tx.insert(resourceCategories).values({ resourceId: row.id, categoryId: c.id });
  for (const [position, name] of TAGS.entries()) {
    let [tag] = await tx.select().from(tags).where(eq(tags.name, name));
    if (!tag) [tag] = await tx.insert(tags).values({ name }).returning();
    await tx.insert(resourceTags).values({ resourceId: row.id, tagId: tag.id, position });
  }
  console.log(`added #${row.id} ${LISTING.name}`);
});

console.log('\nDone.');
client.close();
