/**
 * One-off data fix (2026-12-04), approved by Melissa on Dec 3:
 *  1. Publishes "Winter shelter and warming centers in Sacramento and Placer counties" from
 *     scripts/data/posts/warming-centers-sacramento-placer.md (her edited Google Doc).
 *  2. Blog posts no longer have images: clears every post's cover image and takes image Markdown
 *     out of post bodies. Each removed image's address is printed first, so it can be put back.
 *     The image files themselves (blog_media) are kept.
 *   npm run data -- scripts/data/blog-2026-12-04.mts            # dry run
 *   npm run data -- scripts/data/blog-2026-12-04.mts --apply    # make the change
 */
import { readFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');

const NEW_POST = {
  slug: 'warming-centers-sacramento-placer',
  title: 'Winter shelter and warming centers in Sacramento and Placer counties',
  description:
    'Where to get warm on cold nights in Sacramento and Placer counties: who to call, where respite centers open, free rides, and what to bring.',
  body: readFileSync(
    new URL('./posts/warming-centers-sacramento-placer.md', import.meta.url),
    'utf8',
  ),
  author: 'Melissa Zimmerman',
  categories: ['Shelter & Housing'],
  // Noon UTC, as the admin saves dates, so it shows as Dec 4 in US time zones.
  publishedAt: new Date('2026-12-04T12:00:00Z'),
};

/** Markdown images, plus a line that held nothing but an image. */
const IMAGE = /!\[[^\]]*\]\([^)]*\)/g;
const HAS_IMAGE = /!\[[^\]]*\]\([^)]*\)/;
const stripImages = (body: string) =>
  body
    .split('\n')
    .filter((line) => !(HAS_IMAGE.test(line) && !line.replace(IMAGE, '').trim()))
    .map((line) => line.replace(IMAGE, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const posts = await db.select().from(blogPosts);
console.log(`${posts.length} posts now:`);
const changes: { id: number; slug: string; body: string }[] = [];
for (const p of posts) {
  const images = p.body.match(IMAGE) ?? [];
  console.log(
    `  #${p.id} ${p.status} ${p.slug}  cover=${p.coverImage ?? 'none'}  body images=${images.length}`,
  );
  if (p.coverImage)
    console.log(`      REMOVE cover ${p.coverImage} (alt: ${JSON.stringify(p.coverAlt)})`);
  for (const img of images) console.log(`      REMOVE body image ${img}`);
  if (p.coverImage || p.coverAlt || images.length)
    changes.push({ id: p.id, slug: p.slug, body: stripImages(p.body) });
}

const exists = posts.some((p) => p.slug === NEW_POST.slug);
if (exists) console.log(`\nSKIP new post: "${NEW_POST.slug}" already exists`);
else
  console.log(
    `\nADD post "${NEW_POST.title}" at /blog/${NEW_POST.slug}, published ${NEW_POST.publishedAt.toISOString()} (${NEW_POST.body.length} characters)`,
  );
if (HAS_IMAGE.test(NEW_POST.body)) {
  console.error('STOPPED, nothing changed: the new post contains an image');
  client.close();
  process.exit(1);
}
console.log(`CLEAR images on ${changes.length} post(s)`);

if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}

for (const c of changes) {
  await db
    .update(blogPosts)
    .set({
      coverImage: null,
      coverAlt: null,
      body: c.body,
      updatedBy: 'data-fix 2026-12-04',
      updatedAt: new Date(),
    })
    .where(eq(blogPosts.id, c.id));
  console.log(`  cleared #${c.id} ${c.slug}`);
}
if (!exists) {
  await db
    .insert(blogPosts)
    .values({ ...NEW_POST, status: 'published', updatedBy: 'data-fix 2026-12-04' });
  console.log(`  added /blog/${NEW_POST.slug}`);
}
console.log('\nDone.');
client.close();
