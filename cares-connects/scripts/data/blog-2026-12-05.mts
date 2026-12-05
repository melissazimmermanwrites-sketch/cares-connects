/**
 * One-off data fix (2026-12-04), approved by Melissa ("publish this one tomorrow"): schedules "How
 * to apply for CalFresh in Sacramento and Placer counties" at
 * /blog/how-to-apply-for-calfresh-sacramento-placer for Dec 5, 2026, from
 * scripts/data/posts/how-to-apply-for-calfresh-sacramento-placer.md (her Google Doc "DRAFT 3", with
 * the publishing-details note removed, links made site-relative, and the North Lake Tahoe number
 * taken out: (530) 546-1912 is that office's fax). A published post appears on the site once its
 * date arrives. Adds the post only; touches no other post.
 *   npm run data -- scripts/data/blog-2026-12-05.mts            # dry run
 *   npm run data -- scripts/data/blog-2026-12-05.mts --apply    # schedule it
 */
import { readFileSync } from 'node:fs';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');

const NEW_POST = {
  slug: 'how-to-apply-for-calfresh-sacramento-placer',
  title: 'How to apply for CalFresh in Sacramento and Placer counties',
  description:
    'Who qualifies for CalFresh, how to apply online or by phone in Sacramento and Placer counties, how to get help fast, and what changed in 2026.',
  body: readFileSync(new URL('./posts/how-to-apply-for-calfresh-sacramento-placer.md', import.meta.url), 'utf8'),
  author: 'Melissa Zimmerman',
  categories: ['Food'],
  // Noon UTC, as the admin saves dates: shows as Dec 5 and goes live at 4 a.m. Pacific that day.
  publishedAt: new Date('2026-12-05T12:00:00Z'),
};

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
const posts = await db.select({ id: blogPosts.id, slug: blogPosts.slug, status: blogPosts.status }).from(blogPosts);
console.log(`${posts.length} posts now: ${posts.map((p) => `#${p.id} ${p.status} ${p.slug}`).join('; ')}`);

const problem = posts.some((p) => p.slug === NEW_POST.slug)
  ? `"${NEW_POST.slug}" already exists`
  : /!\[[^\]]*\]\([^)]*\)/.test(NEW_POST.body)
    ? 'the post contains an image'
    : /—/.test(NEW_POST.body + NEW_POST.title + NEW_POST.description)
      ? 'the post contains an em dash'
      : '';

console.log(`\nADD "${NEW_POST.title}" at /blog/${NEW_POST.slug}`);
console.log(`  description (${NEW_POST.description.length} chars): ${NEW_POST.description}`);
console.log(`  categories: ${NEW_POST.categories.join(', ')}; goes live ${NEW_POST.publishedAt.toISOString()}; body ${NEW_POST.body.length} characters`);
const links = NEW_POST.body.match(/\]\(([^)]+)\)/g) ?? [];
console.log(`  links: ${links.map((l) => l.slice(2, -1)).join(' ')}`);

if (problem) console.log(`\nSTOPPED, nothing changed: ${problem}`);
else if (!apply) console.log('\nDry run only. Re-run with --apply to schedule it.');
else {
  await db.insert(blogPosts).values({ ...NEW_POST, status: 'published', updatedBy: 'data-fix 2026-12-05' });
  console.log(`\nDone: scheduled /blog/${NEW_POST.slug} for ${NEW_POST.publishedAt.toISOString()}`);
}
client.close();
