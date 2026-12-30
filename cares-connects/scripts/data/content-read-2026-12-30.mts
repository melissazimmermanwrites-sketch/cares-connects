/**
 * Read only (2026-12-30, Content and SEO run): prints the PUBLIC fields of live listings used for
 * page copy, posts and small edits. No internal notes, contact people or typed searches, because
 * workflow logs are public.
 *   npm run data -- scripts/data/content-read-2026-12-30.mts
 */
import { eq } from 'drizzle-orm';
import { db } from '../../src/server/db/client';
import { categories, counties, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const CATS = /mental|legal|crisis/i;
const NAMES = /meals on wheels|caljobs|public authority|yolo ?cares|money ?management|hope cooperative|NAMI|respite|IHSS|in-home supportive/i;
const rows = await db.select().from(resources).where(eq(resources.isActive, true));
const cat = await db.select({ id: resourceCategories.resourceId, n: categories.name }).from(resourceCategories).innerJoin(categories, eq(categories.id, resourceCategories.categoryId));
const cty = await db.select({ id: resourceCounties.resourceId, n: counties.name }).from(resourceCounties).innerJoin(counties, eq(counties.id, resourceCounties.countyId));
const tg = await db.select({ id: resourceTags.resourceId, n: tags.name }).from(resourceTags).innerJoin(tags, eq(tags.id, resourceTags.tagId));
const of = (l: { id: number; n: string }[], id: number) => l.filter((x) => x.id === id).map((x) => x.n);
let count = 0;
for (const r of rows.sort((a, b) => a.id - b.id)) {
  const cs = of(cat, r.id);
  if (!cs.some((c) => CATS.test(c)) && !NAMES.test(r.name)) continue;
  count++;
  console.log('@@' + JSON.stringify({ id: r.id, name: r.name, cats: cs, counties: r.statewide ? ['statewide'] : of(cty, r.id), status: r.verificationStatus, verified: r.verifiedAt?.toISOString().slice(0, 10), phone: r.phone, web: r.website, address: r.address, services: r.services, notes: r.notes, tags: of(tg, r.id) }));
}
console.log(`${count} of ${rows.length} active listings`);
