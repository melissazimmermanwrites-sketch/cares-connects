/**
 * Blog post 5 (2026-12-27), approved by Melissa ("HART piece has been edited and is ready to
 * publish"): publishes "What is a HART?" at /blog/hart-homeless-assistance-resource-teams now, from
 * scripts/data/posts/hart-homeless-assistance-resource-teams.md (her edited Google Doc "DRAFT 5",
 * with the publishing details removed and links made site-relative). One change from the Doc:
 * ranchocordovahart.org is offline, so the two lines that sent readers to it (winter dates, chat
 * button) give the City navigator line. Adds the post only; touches no other post.
 *   npm run data -- scripts/data/blog-2026-12-27.mts            # dry run
 *   npm run data -- scripts/data/blog-2026-12-27.mts --apply    # publish it
 */
import { readFileSync } from 'node:fs';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');

const NEW_POST = {
  slug: 'hart-homeless-assistance-resource-teams',
  title: 'What is a HART? Local help for people without a home in Sacramento County',
  description:
    'HARTs are local nonprofits that run winter shelters, rent help and housing in Citrus Heights, Folsom, Rancho Cordova and Elk Grove. What each one offers and how to reach it.',
  body: readFileSync(new URL('./posts/hart-homeless-assistance-resource-teams.md', import.meta.url), 'utf8'),
  author: 'Melissa Zimmerman',
  categories: ['Shelter & Housing'],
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
  await db.insert(blogPosts).values({ ...NEW_POST, status: 'published', updatedBy: 'data-fix 2026-12-27' });
  console.log(`\nDone: published /blog/${NEW_POST.slug} at ${NEW_POST.publishedAt.toISOString()}`);
}
client.close();
