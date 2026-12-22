/**
 * #524 Celebration Family Worship Center (Sheridan): verified by the church's email reply to
 * Melissa, with its 2027 schedule (Dec 22, 2026).
 *   - verification_status verified, verified_at now.
 *   - Services and notes: the church's distribution is indoors (we said curbside); 2027 dates;
 *     the separate Feeding the Foothills drive-through; call or text.
 *   - Removes the "curbside" tag. Contact person set (staff only).
 *   npm run data -- scripts/data/verify-524-2026-12-22.mts            # dry run
 *   npm run data -- scripts/data/verify-524-2026-12-22.mts --apply    # make the change
 */
import { and, eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: verify-524-2026-12-22.mts';
const ID = 524;
const now = new Date();

const SERVICES =
  'Free indoor food distribution on the 4th Wednesday of the month, 6 to 8 PM. ' +
  '2027 dates: January 27, February 24, March 24, April 28, May 26, June 23, July 28, August 25, September 22, October 27, November 24 and December 22. ' +
  'Feeding the Foothills also runs a free drive-through food distribution at the church on the 2nd Wednesday of the month, 10 AM to noon.';
const NOTES =
  'Call or text (530) 923-1849 with questions. Second phone: (916) 521-4533. ' +
  'Partner agency of Feeding the Foothills (formerly Placer Food Bank).';
const INTERNAL =
  'Dec 22 2026: verified by email reply to Melissa from Lisa Ringelberg (wife of the pastor), with the 2027 schedule PDF. Confirmed: active Feeding the Foothills partner; own distribution 4th Wednesday 6 to 8 PM, indoors (we had curbside); FTF drive-through 2nd Wednesday 10 AM to noon, dates in the PDF. She says the listed number is the pastor, Cardin Ringelberg, and is correct (she did not say which of our two numbers; (916) 521-4533 not separately confirmed). Contact by phone or text; the church rarely checks email. Drive-through location (5721 10th St, the church) is from the Feeding the Foothills 2026 Free Food Distributions flyer, not her email. No other services mentioned.';

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
const [r] = await db.select().from(resources).where(eq(resources.id, ID));
const links = await db
  .select({ id: tags.id, name: tags.name })
  .from(resourceTags)
  .innerJoin(tags, eq(tags.id, resourceTags.tagId))
  .where(eq(resourceTags.resourceId, ID));

if (!r || !r.isActive || !/^Celebration Family Worship Center/.test(r.name)) {
  console.log(`STOPPED, nothing changed: #${ID} is ${r?.name ?? 'missing'}, active ${r?.isActive}`);
} else if (r.internalNotes?.includes('Dec 22 2026: verified by email')) {
  console.log('Already applied, nothing changed.');
} else {
  const set = {
    services: SERVICES,
    notes: NOTES,
    contactPerson: r.contactPerson ?? 'Pastor Cardin Ringelberg',
    internalNotes: r.internalNotes ? `${r.internalNotes}\n${INTERNAL}` : INTERNAL,
    verificationStatus: 'verified' as const,
    verifiedAt: now,
  };
  const curbside = links.find((t) => t.name === 'curbside');
  console.log('BEFORE', JSON.stringify({ ...r, tags: links.map((t) => t.name) }, null, 2));
  console.log('AFTER', JSON.stringify({ ...set, removeTag: curbside?.name ?? null }, null, 2));
  if (apply) {
    await db.transaction(async (tx) => {
      await tx.update(resources).set({ ...set, updatedBy: BY, updatedAt: now }).where(eq(resources.id, ID));
      if (curbside)
        await tx
          .delete(resourceTags)
          .where(and(eq(resourceTags.resourceId, ID), eq(resourceTags.tagId, curbside.id)));
    });
  }
  console.log(apply ? '\nDone.' : '\nDry run only. Re-run with --apply.');
}
client.close();
