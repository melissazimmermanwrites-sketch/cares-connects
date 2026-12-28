/**
 * Blog post 7 (2026-12-27), approved by Melissa in chat ("ship it all - build, link, publish"; "the
 * guide is good"): publishes the IHSS guide, from her Google Doc "DRAFT 8" with the publishing details
 * and editor notes removed and a "Find more help at home" section added.
 * Also gives every /resource/ link in every post the listing's current full address, so readers and
 * crawlers skip a redirect (or the merged listing's address, when it was merged). Changes no wording.
 *   npm run data -- scripts/data/blog-2026-12-27b.mts            # dry run
 *   npm run data -- scripts/data/blog-2026-12-27b.mts --apply    # publish and fix the links
 */
import { readFileSync } from 'node:fs';
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts, categories, resources } from '../../src/server/db/schema';
import { mergedTarget } from '../../src/server/queries';
import { resourceParam } from '../../src/shared/slug';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: blog-2026-12-27b';
const LINK = /\]\((?:https:\/\/caresconnects\.org)?\/resource\/(\d+)(?:-[a-z0-9-]*)?\)/g;
console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const problems: string[] = [];
async function fullLinks(label: string, body: string): Promise<string> {
  const ids = [...new Set([...body.matchAll(LINK)].map((m) => Number(m[1])))];
  const to = new Map<number, string>();
  for (const id of ids) {
    const [row] = await db.select().from(resources).where(eq(resources.id, id));
    const target = row?.isActive ? row : await mergedTarget(id);
    if (target) to.set(id, `/resource/${resourceParam(target)}`);
    else console.log(`  NOTE ${label}: listing #${id} is not active; link left as it is`);
  }
  return body.replace(LINK, (whole, id: string) => {
    const path = to.get(Number(id));
    const next = path ? `](${path})` : whole;
    if (next !== whole) console.log(`  ${label}: ${whole.slice(1)} -> ${next.slice(1)}`);
    return next;
  });
}

const slug = 'get-paid-to-care-for-a-family-member-ihss';
const raw = readFileSync(new URL(`./posts/${slug}.md`, import.meta.url), 'utf8');
const NEW_POST = {
  slug,
  title: 'How to get paid by IHSS to care for family in Placer and Sacramento',
  description:
    "California's IHSS program can pay a spouse, parent, adult child or friend to care for someone at home. Who qualifies and how to apply in Placer and Sacramento.",
  body: await fullLinks('new guide', raw),
  author: 'Melissa Zimmerman',
  categories: ['In-home Help', 'Disability Support'],
  publishedAt: new Date(),
};
const posts = await db.select().from(blogPosts);
if (posts.some((p) => p.slug === slug)) problems.push(`"${slug}" already exists`);
if (/—|–/.test(NEW_POST.body + NEW_POST.title + NEW_POST.description)) problems.push('the post contains a dash');
if (/NEED:|Editor notes|about:blank/.test(NEW_POST.body)) problems.push('the post contains editor notes');
const names = await db.select({ name: categories.name }).from(categories).where(inArray(categories.name, NEW_POST.categories));
if (names.length !== NEW_POST.categories.length) problems.push('a category name does not match the directory');

const changed: { id: number; slug: string; body: string }[] = [];
for (const p of posts) {
  const body = await fullLinks(p.slug, p.body);
  if (body !== p.body) changed.push({ id: p.id, slug: p.slug, body });
}
console.log(`\nADD "${NEW_POST.title}" at /blog/${slug} (${NEW_POST.body.length} characters, description ${NEW_POST.description.length})`);
console.log(`LINKS in ${changed.length} existing posts: ${changed.map((c) => c.slug).join(', ')}`);

if (problems.length) console.log(`\nSTOPPED, nothing changed: ${problems.join('; ')}`);
else if (!apply) console.log('\nDry run only. Re-run with --apply.');
else {
  await db.transaction(async (tx) => {
    await tx.insert(blogPosts).values({ ...NEW_POST, status: 'published', updatedBy: BY });
    for (const c of changed) await tx.update(blogPosts).set({ body: c.body, updatedBy: BY }).where(eq(blogPosts.id, c.id));
  });
  console.log(`\nDone: published /blog/${slug}`);
}
client.close();
