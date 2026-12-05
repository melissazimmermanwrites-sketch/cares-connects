/**
 * One-off data fix (2026-12-04), approved by Melissa ("ready to go live"): publishes "Behind on
 * your SMUD or PG&E bill? Here's where to get help" at /blog/help-paying-smud-pge-bills from
 * scripts/data/posts/help-paying-smud-pge-bills.md (her Google Doc "DRAFT 2: Help paying SMUD and
 * PG&E bills in Sacramento and Placer counties", with the publishing-details note removed, links
 * made site-relative, and the Diocesan Council link pointed at #412, which #411 merged into today).
 * Adds the post only; touches no other post. Stops if the slug already exists or the body has an image.
 *   npm run data -- scripts/data/blog-2026-12-04b.mts            # dry run
 *   npm run data -- scripts/data/blog-2026-12-04b.mts --apply    # make the change
 */
import { readFileSync } from 'node:fs';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');

const NEW_POST = {
  slug: 'help-paying-smud-pge-bills',
  title: "Behind on your SMUD or PG&E bill? Here's where to get help",
  description:
    "Behind on your energy bill? How to get SMUD's EAPR discount, PG&E CARE, and one-time HEAP payments in Sacramento and Placer counties, with 2026 income limits.",
  body: readFileSync(new URL('./posts/help-paying-smud-pge-bills.md', import.meta.url), 'utf8'),
  author: 'Melissa Zimmerman',
  categories: ['Financial Aid'],
  // Noon UTC, as the admin saves dates, so it shows as Dec 4 in US time zones and is live at once.
  publishedAt: new Date('2026-12-04T12:00:00Z'),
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
console.log(`  categories: ${NEW_POST.categories.join(', ')}; published ${NEW_POST.publishedAt.toISOString()}; body ${NEW_POST.body.length} characters`);
const links = NEW_POST.body.match(/\]\(([^)]+)\)/g) ?? [];
console.log(`  links: ${links.map((l) => l.slice(2, -1)).join(' ')}`);

if (problem) console.log(`\nSTOPPED, nothing changed: ${problem}`);
else if (!apply) console.log('\nDry run only. Re-run with --apply to publish.');
else {
  await db.insert(blogPosts).values({ ...NEW_POST, status: 'published', updatedBy: 'data-fix 2026-12-04b' });
  console.log(`\nDone: published /blog/${NEW_POST.slug}`);
}
client.close();
