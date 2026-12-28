/**
 * IHSS overlap, step 1 (2026-12-27). Melissa: "Lets fix the overlapping IHSS listings."
 * Three listings compete for the same searches: #181 (both counties), #281 (Placer), #335 (Sacramento). #286 and #346 are the Public Authorities, which enroll caregivers, so they stay as they are.
 * This makes the two county listings complete enough to stand on their own: services text that answers
 * who qualifies, can family be paid, and how to apply; the Disability Support category #181 is in; and
 * the search tags #181 has that they lack. #181 itself is retired in step 2, when the guide it will
 * redirect to is published. Prints every active listing that mentions IHSS in its name.
 *   npm run data -- scripts/data/ihss-2026-12-27.mts            # dry run
 *   npm run data -- scripts/data/ihss-2026-12-27.mts --apply    # make the changes
 */
import { and, eq, inArray, like, or } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, resourceCategories, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: ihss-2026-12-27.mts';
const ADD_TAGS = ['caregiver payment', 'family caregiver', 'in-home care', 'children with disabilities', 'protective supervision', 'government'];

const EDITS = [
  {
    id: 281,
    name: /^Placer County Health and Human Services \(In-Home Supportive Services/,
    services:
      'IHSS is the Medi-Cal program that pays a caregiver, who can be a family member or friend, to help someone stay safely at home. Covered help can include bathing, dressing and other personal care, meals, laundry, housecleaning, grocery shopping, going along to medical appointments, and protective supervision for people with a mental impairment. Who qualifies: people who have or qualify for Medi-Cal, live at home in Placer County, need help to stay there safely, and are 65 or older, blind, or disabled, including children. How to apply: fill out the county IHSS application and the Health Care Certification (a licensed health care professional completes page 2), fax both to (916) 787-8922, ATTN: IHSS Intake, then call Placer County Adult Intake at (916) 787-8860 or toll free (888) 886-5401. A social worker visits and sets the monthly hours. Spouses can be paid for some tasks, such as personal care, but usually not for housework. Offices are open Monday to Thursday 8:00 a.m. to 5:30 p.m. and Friday 8:00 a.m. to 5:00 p.m.',
  },
  {
    id: 335,
    name: /^Sacramento County Department of Child, Family,? and Adult Services \(In-Home Supportive Services/,
    services:
      'IHSS is the Medi-Cal program that pays a caregiver, who can be a family member or friend, to help someone stay safely at home. Covered help can include bathing, dressing and other personal care, meals, laundry, housecleaning, grocery shopping, going along to medical appointments, and protective supervision for people with a mental impairment. Who qualifies: people who have or qualify for Medi-Cal, live at home in Sacramento County, need help to stay there safely, and are 65 or older, blind, or disabled, including children. How to apply: call (916) 874-9471, Monday to Friday, 9:00 a.m. to 4:00 p.m., and the county takes the application by phone, or mail an application to PO Box 269131, Sacramento, CA 95826. A health care professional completes a Health Care Certification, and a social worker visits and sets the monthly hours. Spouses can be paid for some tasks, such as personal care, but usually not for housework.',
  },
];

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

async function show(id: number) {
  const cats = await db.select({ slug: categories.slug }).from(resourceCategories).innerJoin(categories, eq(categories.id, resourceCategories.categoryId)).where(eq(resourceCategories.resourceId, id));
  const tg = await db.select({ name: tags.name }).from(resourceTags).innerJoin(tags, eq(tags.id, resourceTags.tagId)).where(eq(resourceTags.resourceId, id));
  return { cats: cats.map((c) => c.slug), tags: tg.map((t) => t.name) };
}

const all = await db.select().from(resources).where(and(eq(resources.isActive, true), or(like(resources.name, '%IHSS%'), like(resources.name, '%In-Home Supportive%'))));
for (const r of all) {
  const s = await show(r.id);
  console.log(`#${r.id} ${r.name}\n  phone ${r.phone} | ${r.website}\n  categories: ${s.cats.join(', ')}\n  tags: ${s.tags.join(', ')}\n  services: ${r.services}\n  notes: ${r.notes}\n`);
}

const problems: string[] = [];
const [disability] = await db.select().from(categories).where(eq(categories.slug, 'disability-support'));
if (!disability) problems.push('no disability-support category');
const tagRows = await db.select().from(tags).where(inArray(tags.name, ADD_TAGS));
const missingTags = ADD_TAGS.filter((t) => !tagRows.some((r) => r.name === t));
for (const e of EDITS) {
  const r = all.find((x) => x.id === e.id);
  if (!r || !e.name.test(r.name)) problems.push(`#${e.id} is not the expected active listing (${r?.name ?? 'missing'})`);
  if (/[\u2013\u2014]/.test(e.services)) problems.push(`#${e.id} text has a dash`);
}
console.log(`Tags to create: ${missingTags.join(', ') || 'none'}`);

if (problems.length) console.log(`\nSTOPPED, nothing changed: ${problems.join('; ')}`);
else {
  for (const e of EDITS) {
    const s = await show(e.id);
    console.log(`\n#${e.id}\n  SERVICES AFTER: ${e.services}\n  add category: ${s.cats.includes('disability-support') ? 'already there' : 'disability-support'}\n  add tags: ${ADD_TAGS.filter((t) => !s.tags.includes(t)).join(', ')}`);
  }
  if (!apply) console.log('\nDry run only. Re-run with --apply.');
  else {
    await db.transaction(async (tx) => {
      if (missingTags.length) await tx.insert(tags).values(missingTags.map((name) => ({ name }))).onConflictDoNothing();
      const ids = await tx.select().from(tags).where(inArray(tags.name, ADD_TAGS));
      for (const e of EDITS) {
        await tx.update(resources).set({ services: e.services, updatedBy: ACTOR, updatedAt: new Date() }).where(eq(resources.id, e.id));
        await tx.insert(resourceCategories).values({ resourceId: e.id, categoryId: disability!.id }).onConflictDoNothing();
        await tx.insert(resourceTags).values(ids.map((t, i) => ({ resourceId: e.id, tagId: t.id, position: 100 + i }))).onConflictDoNothing();
      }
    });
    for (const e of EDITS) {
      const [r] = await db.select().from(resources).where(eq(resources.id, e.id));
      const s = await show(e.id);
      console.log(`CHECK #${e.id} text ${r?.services === e.services ? 'ok' : 'WRONG'}; categories ${s.cats.join(', ')}; ${s.tags.length} tags`);
    }
    console.log('\nDone.');
  }
}
client.close();
