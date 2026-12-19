/**
 * Blog edit (2026-12-18), Melissa's request: the winter shelter and warming centers post gains a
 * section on the winter shelters run by city HARTs (Homeless Assistance Resource Teams), linking the
 * new listings #534 Citrus Heights HART, #535 HART of Folsom and #537 Rancho Cordova HART.
 * Inserted just before the Placer County section. Prints the before and after text.
 *   npm run data -- scripts/data/blog-2026-12-18.mts            # dry run
 *   npm run data -- scripts/data/blog-2026-12-18.mts --apply    # make the change
 */
import { eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const SLUG = 'warming-centers-sacramento-placer';
const ANCHOR = '## How winter shelter works in Placer County';
const SECTION = `## Winter shelters run by local HARTs

In several Sacramento County cities, a local nonprofit called a HART (Homeless Assistance Resource Team) runs its own winter shelter with churches and volunteers. Each HART is a separate organization, so contact the one in your city.

- [**HART of Folsom**](/resource/535): the Folsom Winter Shelter runs January 3 to February 28, 2027. Call **(916) 805-9746** to ask how to get a bed.
- [**Citrus Heights HART**](/resource/534): its Winter Sanctuary offers overnight shelter on cold winter nights. Call a HART navigator at **(916) 698-9598** to find out what's open.
- [**Rancho Cordova HART**](/resource/537): runs a Winter Sanctuary with an intake site at 10009 Folsom Blvd., Suite 100. Check [ranchocordovahart.org](https://www.ranchocordovahart.org) or call 2-1-1 before you go.

`;

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
if (/\u2014|\u2013/.test(SECTION)) throw new Error('dash character in SECTION');
const [post] = await db.select().from(blogPosts).where(eq(blogPosts.slug, SLUG));
if (!post) {
  console.log(`STOPPED, nothing changed: no post ${SLUG}`);
} else {
  const n = post.body.split(ANCHOR).length - 1;
  if (n !== 1) console.log(`STOPPED, nothing changed: anchor found ${n} times`);
  else if (post.body.includes('## Winter shelters run by local HARTs')) console.log('SKIP: section already there');
  else {
    const body = post.body.replace(ANCHOR, SECTION + ANCHOR);
    console.log(`#${post.id} ${post.slug} (${post.status})`);
    console.log(`BEFORE body (${post.body.length} characters):\n${post.body}\n`);
    console.log(`INSERT before "${ANCHOR}":\n${SECTION}`);
    console.log(`AFTER body: ${body.length} characters`);
    if (apply) {
      await db.update(blogPosts).set({ body, updatedAt: new Date() }).where(eq(blogPosts.id, post.id));
      console.log('Done.');
    } else console.log('\nDry run only. Re-run with --apply.');
  }
}
client.close();
