/**
 * IHSS overlap, step 2: archives #181, the combined Placer and Sacramento IHSS listing, once the guide
 * is live. Its address redirects to the guide (src/server/redirects.ts, deployed with this branch).
 * Order: publish the guide, merge this branch and let it deploy, then apply this script.
 * Stops if the guide is not published or #281 and #335 are not both active.
 *   npm run data -- scripts/data/ihss-retire-181.mts            # dry run
 *   npm run data -- scripts/data/ihss-retire-181.mts --apply    # archive it
 */
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts, resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const SLUG = 'get-paid-to-care-for-a-family-member-ihss';
console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const rows = await db.select().from(resources).where(inArray(resources.id, [181, 281, 335]));
const old = rows.find((r) => r.id === 181);
const [post] = await db.select().from(blogPosts).where(eq(blogPosts.slug, SLUG));
const live = post?.status === 'published' && post.publishedAt !== null && post.publishedAt <= new Date();
const problem = !old || !/^In-Home Supportive Services \(IHSS, Placer and Sacramento/.test(old.name)
  ? '#181 is not the expected listing'
  : !old.isActive
    ? '#181 is already archived'
    : [281, 335].some((id) => !rows.find((r) => r.id === id)?.isActive)
      ? '#281 and #335 must both be active'
      : !live
        ? `the guide /blog/${SLUG} is not published yet`
        : '';

if (problem) console.log(`STOPPED, nothing changed: ${problem}`);
else {
  console.log(`BEFORE ${JSON.stringify(old, null, 1)}\n\nARCHIVE #181; its address goes to /blog/${SLUG}`);
  if (!apply) console.log('\nDry run only. Re-run with --apply.');
  else {
    const note = `Archived: replaced by the county IHSS listings #281 and #335 and the guide /blog/${SLUG} (Melissa, Dec 27, 2026).`;
    await db
      .update(resources)
      .set({ isActive: false, internalNotes: [old!.internalNotes, note].filter(Boolean).join(' '), updatedBy: 'data-fix: ihss-retire-181.mts', updatedAt: new Date() })
      .where(eq(resources.id, 181));
    console.log('\nDone.');
  }
}
client.close();
