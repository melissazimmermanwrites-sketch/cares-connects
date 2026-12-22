/**
 * Blog post 6 (2026-12-22): publishes "Free food pantries and drive-thru dates in Placer County" at
 * /blog/free-food-placer-county, from scripts/data/posts/free-food-placer-county.md (Google Doc
 * "DRAFT 6", publishing details and editor notes removed, links made site-relative).
 *   npm run data -- scripts/data/blog-2026-12-22.mts            # dry run
 *   npm run data -- scripts/data/blog-2026-12-22.mts --apply    # publish it
 */
import { readFileSync } from 'node:fs';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');

const NEW_POST = {
  slug: 'free-food-placer-county',
  title: 'Free food pantries and drive-thru dates in Placer County',
  description:
    'Where to get free groceries in Roseville, Rocklin, Lincoln, Sheridan, Colfax and Foresthill, including monthly drive-thrus and pantries open every week.',
  body: readFileSync(new URL('./posts/free-food-placer-county.md', import.meta.url), 'utf8'),
  author: 'Melissa Zimmerman',
  categories: ['Food'],
  // Now: the post is live as soon as the apply run finishes.
  publishedAt: new Date(),
};

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
const posts = await db.select({ id: blogPosts.id, slug: blogPosts.slug, status: blogPosts.status }).from(blogPosts);
console.log(`${posts.length} posts now: ${posts.map((p) => `#${p.id} ${p.status} ${p.slug}`).join('; ')}`);

const problem = posts.some((p) => p.slug === NEW_POST.slug)
  ? `"${NEW_POST.slug}" already exists`
  : /!\[[^\]]*\]\([^)]*\)/.test(NEW_POST.body)
    ? 'the post contains an image'
    : /—|–/.test(NEW_POST.body + NEW_POST.title + NEW_POST.description)
      ? 'the post contains an em dash'
      : '';

console.log(`\nADD "${NEW_POST.title}" at /blog/${NEW_POST.slug}`);
console.log(`  description (${NEW_POST.description.length} chars): ${NEW_POST.description}`);
console.log(`  categories: ${NEW_POST.categories.join(', ')}; goes live ${NEW_POST.publishedAt.toISOString()}; body ${NEW_POST.body.length} characters`);
const links = NEW_POST.body.match(/\]\(([^)]+)\)/g) ?? [];
console.log(`  links: ${links.map((l) => l.slice(2, -1)).join(' ')}`);

if (problem) console.log(`\nSTOPPED, nothing changed: ${problem}`);
else if (!apply) console.log('\nDry run only. Re-run with --apply to publish it.');
else {
  await db.insert(blogPosts).values({ ...NEW_POST, status: 'published', updatedBy: 'data-fix 2026-12-22' });
  console.log(`\nDone: published /blog/${NEW_POST.slug} at ${NEW_POST.publishedAt.toISOString()}`);
}
client.close();
