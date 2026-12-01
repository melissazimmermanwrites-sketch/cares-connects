/**
 * One-off data fix (2026-12-01), approved by Melissa the same day:
 *  1. Archive A Community For Peace (closed).
 *  2. Archive The Lazarus Project, Inc. (no longer operating).
 *  3. Full Circle Treatment Center is now Granite Wellness Centers' Full Circle Adolescent
 *     Program in Roseville: rename, update contact details and services from granitewellness.org,
 *     add a Medi-Cal tag, and mark it verified.
 *
 * Archived listings leave the site but stay in admin and can be restored. Each listing is found
 * by its exact name; anything unexpected stops the run before anything changes.
 *   npm run data -- scripts/data/fixes-2026-12-01b.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-01b.mts --apply    # make the changes
 */
import { and, eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: fixes-2026-12-01b';
const today = new Date();

const ARCHIVE = ['A Community For Peace', 'The Lazarus Project, Inc.'];
const OLD_NAME = 'Full Circle Treatment Center';

const GRANITE = {
  name: 'Granite Wellness Centers (Full Circle Adolescent Program)',
  website: 'https://www.granitewellness.org/adolescent-treatment/',
  phone: '(916) 782-3737',
  address: '406 Sunrise Avenue, Suite 100, Roseville, CA 95661',
  services:
    'Substance use treatment for teens and their families at the Roseville outpatient office. The Full Circle Adolescent Program offers up to a year of services for teens and their parents, with personalized treatment plans and family participation. The Adolescent Outpatient Program is no cost for qualified consenting minors through Medi-Cal. Also a fee-for-service Student Intervention Program (financial help may be available through schools and probation). The Roseville office also offers intensive outpatient and adult programs, Parent Project parenting classes, drug testing, DUI classes and Mothers in Recovery. Toll-free: 1-855-467-3496.',
  notes:
    'Nonprofit (granitewellness.org/foundation: "As a nonprofit organization, your gift is tax deductible"). Formerly listed as Full Circle Treatment Center (730 Sunrise Ave, (916) 787-4357); Full Circle is now a program of Granite Wellness Centers. Auburn and Lincoln offices have moved to Roseville. Program details, address and phone confirmed on granitewellness.org on 2026-12-01.',
  addTags: ['medi-cal'],
};

function fail(msg: string): never {
  console.error(`STOPPED, nothing changed: ${msg}`);
  client.close();
  process.exit(1);
}

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const rows = await db
  .select()
  .from(resources)
  .where(and(eq(resources.isActive, true), inArray(resources.name, [...ARCHIVE, OLD_NAME])));
const byName = (name: string) => {
  const found = rows.filter((r) => r.name === name);
  if (found.length !== 1) fail(`expected one active listing named "${name}", found ${found.length}`);
  return found[0];
};
const archive = ARCHIVE.map(byName);
const fullCircle = byName(OLD_NAME);

const existingTags = await db.select().from(tags).where(inArray(tags.name, GRANITE.addTags));
const links = await db.select().from(resourceTags).where(eq(resourceTags.resourceId, fullCircle.id));

console.log('BEFORE (for restoring by hand if ever needed):');
console.log(JSON.stringify({ resources: rows, fullCircleTags: links }));
console.log('');
for (const r of archive) console.log(`ARCHIVE #${r.id} "${r.name}"`);
console.log(`UPDATE #${fullCircle.id} "${fullCircle.name}" -> "${GRANITE.name}"`);
console.log(`  phone ${fullCircle.phone} -> ${GRANITE.phone}; website -> ${GRANITE.website}; address -> ${GRANITE.address}`);
console.log(`  status ${fullCircle.verificationStatus} -> verified; add tags: ${GRANITE.addTags.join(', ')}`);

if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}

await db.transaction(async (tx) => {
  await tx
    .update(resources)
    .set({ isActive: false, updatedBy: ACTOR, updatedAt: today })
    .where(inArray(resources.id, archive.map((r) => r.id)));
  await tx
    .update(resources)
    .set({
      name: GRANITE.name,
      website: GRANITE.website,
      phone: GRANITE.phone,
      address: GRANITE.address,
      services: GRANITE.services,
      notes: GRANITE.notes,
      verificationStatus: 'verified',
      verifiedAt: today,
      updatedBy: ACTOR,
      updatedAt: today,
    })
    .where(eq(resources.id, fullCircle.id));
  let position = Math.max(-1, ...links.map((l) => l.position)) + 1;
  for (const name of GRANITE.addTags) {
    let tag = existingTags.find((t) => t.name === name);
    if (!tag) [tag] = await tx.insert(tags).values({ name }).returning();
    if (!links.some((l) => l.tagId === tag!.id)) {
      await tx.insert(resourceTags).values({ resourceId: fullCircle.id, tagId: tag!.id, position: position++ });
    }
  }
});

console.log('\nDone.');
client.close();
