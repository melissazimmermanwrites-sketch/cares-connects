/**
 * Blog post 9 (2026-12-28), approved by Melissa in chat ("im done drafting - ship it"): publishes
 * the Acres of Hope post at /blog/acres-of-hope-auburn now, from scripts/data/posts/acres-of-hope-auburn.md
 * (her edited Google Doc "DRAFT 9", with the publishing details removed, links made site-relative and
 * given each listing's full address). The title is her edited headline from the Doc. Adds the post
 * only; touches no other post. The campus street address is deliberately not in the post.
 *   npm run data -- scripts/data/blog-2026-12-28.mts            # dry run
 *   npm run data -- scripts/data/blog-2026-12-28.mts --apply    # publish it
 */
import { readFileSync } from 'node:fs';
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts, categories, resources } from '../../src/server/db/schema';
import { mergedTarget } from '../../src/server/queries';
import { resourceParam } from '../../src/shared/slug';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: blog-2026-12-28';
const LINK = /\]\((?:https:\/\/caresconnects\.org)?\/resource\/(\d+)(?:-[a-z0-9-]*)?\)/g;
console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const problems: string[] = [];
async function fullLinks(body: string): Promise<string> {
  const ids = [...new Set([...body.matchAll(LINK)].map((m) => Number(m[1])))];
  const to = new Map<number, string>();
  for (const id of ids) {
    const [row] = await db.select().from(resources).where(eq(resources.id, id));
    const target = row?.isActive ? row : await mergedTarget(id);
    if (target) to.set(id, `/resource/${resourceParam(target)}`);
    else problems.push(`listing #${id} is not active`);
  }
  return body.replace(LINK, (whole, id: string) => {
    const path = to.get(Number(id));
    const next = path ? `](${path})` : whole;
    console.log(`  link ${whole.slice(1)} -> ${next.slice(1)}`);
    return next;
  });
}

const slug = 'acres-of-hope-auburn';
const raw = readFileSync(new URL(`./posts/${slug}.md`, import.meta.url), 'utf8');
const NEW_POST = {
  slug,
  title: 'Acres of Hope in Auburn offers housing and a fresh start for moms and their kids',
  description:
    'Acres of Hope in Auburn, Placer County, gives homeless moms and their kids a home for up to 2 years. How to apply, volunteer, or shop and donate at ReNew.',
  body: await fullLinks(raw),
  author: 'Melissa Zimmerman',
  categories: ['Shelter & Housing'],
  publishedAt: new Date(),
};
const posts = await db.select({ id: blogPosts.id, slug: blogPosts.slug, status: blogPosts.status }).from(blogPosts);
console.log(`${posts.length} posts now: ${posts.map((p) => `#${p.id} ${p.status} ${p.slug}`).join('; ')}`);
if (posts.some((p) => p.slug === slug)) problems.push(`"${slug}" already exists`);
if (/—|–/.test(NEW_POST.body + NEW_POST.title + NEW_POST.description)) problems.push('the post contains a dash');
if (/NEED:|Editor|Publishing details|docs\.google\.com|Lake Arthur|Applegate/.test(NEW_POST.body)) problems.push('the post contains editor notes, a Docs link or the campus location');
if (/!\[[^\]]*\]\([^)]*\)/.test(NEW_POST.body)) problems.push('the post contains an image');
const names = await db.select({ name: categories.name }).from(categories).where(inArray(categories.name, NEW_POST.categories));
if (names.length !== NEW_POST.categories.length) problems.push('a category name does not match the directory');

console.log(`\nADD "${NEW_POST.title}" at /blog/${slug}`);
console.log(`  description (${NEW_POST.description.length} chars): ${NEW_POST.description}`);
console.log(`  categories: ${NEW_POST.categories.join(', ')}; body ${NEW_POST.body.length} characters`);
const links = NEW_POST.body.match(/\]\(([^)]+)\)/g) ?? [];
console.log(`  links: ${links.map((l) => l.slice(2, -1)).join(' ')}`);

if (problems.length) console.log(`\nSTOPPED, nothing changed: ${problems.join('; ')}`);
else if (!apply) console.log('\nDry run only. Re-run with --apply to publish it.');
else {
  await db.insert(blogPosts).values({ ...NEW_POST, status: 'published', updatedBy: BY });
  console.log(`\nDone: published /blog/${slug} at ${NEW_POST.publishedAt.toISOString()}`);
}
client.close();
