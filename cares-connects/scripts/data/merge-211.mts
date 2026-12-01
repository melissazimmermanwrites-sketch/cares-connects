/**
 * One-off data fix (2026-11-30): the directory had 25 separate 211 listings, one per category,
 * left over from the tab-per-category sheet. This keeps two of them, rewritten as
 *   - 211 Sacramento                       (Sacramento County)
 *   - 211 Connecting Point (Placer County) (Placer County)
 * each linked to every category and tag the 25 had, and ARCHIVES the other 23 (hidden from the
 * site, kept in the admin archive, restorable). Nothing is deleted.
 *
 * Dry run by default; prints the before state as JSON so it can be restored by hand.
 *   npm run data -- scripts/data/merge-211.mts            # dry run
 *   npm run data -- scripts/data/merge-211.mts --apply    # make the change
 */
import { and, eq, inArray, like, or } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import {
  counties,
  resourceCategories,
  resourceCounties,
  resources,
  resourceTags,
  tags,
} from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: merge-211';
const today = new Date();

const SACRAMENTO = {
  name: '211 Sacramento',
  phone: '211',
  website: 'https://www.211sacramento.org/',
  services:
    'Dial 2-1-1 from any phone in Sacramento County for free, confidential referrals 24 hours a day, 365 days a year: food, housing and shelter, utilities, mental health, crisis support, legal aid, transportation and more. Direct line (916) 498-1000; toll-free (844) 546-1464, also from outside the county. Searchable database of 1,600+ programs at 211sacramento.org. Spanish, Hmong, Thai, Lao and Mien in-house, 200+ languages by interpreter.',
  notes:
    'A program of Community Link Capital Region. Hearing impaired: dial 7-1-1 and ask for 2-1-1. Does not ask about immigration status. Listed last in every category per database convention. Merged from 25 per-category 211 listings on 2026-11-30; the old listings are archived.',
  county: 'sacramento',
  dropTags: ['placer county', 'auburn', 'roseville', 'both counties'],
};

const PLACER = {
  name: '211 Connecting Point (Placer County)',
  phone: '211',
  website: 'https://211connectingpoint.org/placer-county/',
  services:
    'Dial 2-1-1 or (833) 342-5211 (1-833-DIAL211) anywhere in Placer County, 24/7/365, no eligibility requirements. Text your ZIP code to 898211. Searchable database at cde.211connectingpoint.org with translation in 10+ languages. Also the coordinated entry access point for Placer homeless services; Homeless Resource Helpline (833) 375-2237.',
  notes:
    'Operated by Connecting Point (Auburn); also serves Nevada County and Tahoe-Truckee. Contact email: callcenter@connectingpoint.org. Hearing impaired: dial 7-1-1 and ask for 2-1-1. Does not ask about immigration status. Listed last in every category per database convention. Merged from 25 per-category 211 listings on 2026-11-30; the old listings are archived.',
  county: 'placer',
  dropTags: ['sacramento county', 'sacramento', 'both counties', 'homeless services press 8'],
};

function fail(msg: string): never {
  console.error(`STOPPED, nothing changed: ${msg}`);
  client.close();
  process.exit(1);
}

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const found = await db
  .select()
  .from(resources)
  .where(and(eq(resources.isActive, true), or(like(resources.name, '211%'), like(resources.name, '2-1-1%'))))
  .orderBy(resources.id);
if (found.length !== 25) fail(`expected 25 active 211 listings, found ${found.length}`);
const ids = found.map((r) => r.id);

const sacKeeper = found.find((r) => (r.mission ?? '').includes('(Community Link Capital Region)'));
const plaKeeper = found.find((r) => (r.website ?? '').includes('211connectingpoint.org/placer-county'));
if (!sacKeeper || !plaKeeper) fail('could not find the two listings to keep');

const catLinks = await db.select().from(resourceCategories).where(inArray(resourceCategories.resourceId, ids));
const tagLinks = await db
  .select({ resourceId: resourceTags.resourceId, position: resourceTags.position, tagId: tags.id, name: tags.name })
  .from(resourceTags)
  .innerJoin(tags, eq(tags.id, resourceTags.tagId))
  .where(inArray(resourceTags.resourceId, ids));
const countyLinks = await db.select().from(resourceCounties).where(inArray(resourceCounties.resourceId, ids));
const countyRows = await db.select().from(counties).where(inArray(counties.slug, ['placer', 'sacramento']));
const countyId = (slug: string) => countyRows.find((c) => c.slug === slug)?.id ?? fail(`county ${slug} missing`);

console.log('BEFORE (for restoring by hand if ever needed):');
console.log(JSON.stringify({ resources: found, catLinks, tagLinks, countyLinks }));
console.log('');

const allCategoryIds = [...new Set(catLinks.map((l) => l.categoryId))];
// Tags in the order they first appear, listing by listing.
const orderedTags: { tagId: number; name: string }[] = [];
for (const id of ids) {
  for (const t of tagLinks.filter((l) => l.resourceId === id).sort((a, b) => a.position - b.position)) {
    if (!orderedTags.some((o) => o.tagId === t.tagId)) orderedTags.push({ tagId: t.tagId, name: t.name });
  }
}
const archive = found.filter((r) => r.id !== sacKeeper.id && r.id !== plaKeeper.id);

const plan = [
  { keeper: sacKeeper, spec: SACRAMENTO },
  { keeper: plaKeeper, spec: PLACER },
].map(({ keeper, spec }) => ({
  keeper,
  spec,
  tagList: orderedTags.filter((t) => !spec.dropTags.includes(t.name.toLowerCase())),
}));

for (const p of plan) {
  console.log(`KEEP #${p.keeper.id} "${p.keeper.name}"  ->  "${p.spec.name}"`);
  console.log(`  county: ${p.spec.county}; categories: ${allCategoryIds.length}; tags: ${p.tagList.length}`);
  console.log(`  phone ${p.spec.phone}; website ${p.spec.website}`);
}
console.log(`ARCHIVE ${archive.length}: ${archive.map((r) => `#${r.id}`).join(' ')}`);

if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}

await db.transaction(async (tx) => {
  for (const p of plan) {
    const id = p.keeper.id;
    await tx
      .update(resources)
      .set({
        name: p.spec.name,
        phone: p.spec.phone,
        website: p.spec.website,
        services: p.spec.services,
        notes: p.spec.notes,
        statewide: false,
        duplicateGroup: null,
        updatedBy: ACTOR,
        updatedAt: today,
      })
      .where(eq(resources.id, id));
    await tx.delete(resourceCategories).where(eq(resourceCategories.resourceId, id));
    await tx.insert(resourceCategories).values(allCategoryIds.map((categoryId) => ({ resourceId: id, categoryId })));
    await tx.delete(resourceCounties).where(eq(resourceCounties.resourceId, id));
    await tx.insert(resourceCounties).values({ resourceId: id, countyId: countyId(p.spec.county) });
    await tx.delete(resourceTags).where(eq(resourceTags.resourceId, id));
    if (p.tagList.length) {
      await tx.insert(resourceTags).values(p.tagList.map((t, position) => ({ resourceId: id, tagId: t.tagId, position })));
    }
  }
  await tx
    .update(resources)
    .set({ isActive: false, updatedBy: ACTOR, updatedAt: today })
    .where(inArray(resources.id, archive.map((r) => r.id)));
});

const after = await db
  .select({ id: resources.id, name: resources.name, isActive: resources.isActive })
  .from(resources)
  .where(inArray(resources.id, ids));
console.log('\nAFTER:');
for (const r of after) if (r.isActive) console.log(`  active #${r.id} ${r.name}`);
console.log(`  archived: ${after.filter((r) => !r.isActive).length}`);
client.close();
