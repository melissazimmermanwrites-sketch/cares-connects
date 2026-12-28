/**
 * Read-only: prints every live listing's search title and description from the current template
 * (src/shared/listing-seo.ts), and flags duplicates and anything too long. Changes nothing.
 *   npm run data -- scripts/data/listing-titles-preview.mts
 */
import { asc, eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, counties, resourceCategories, resourceCounties, resources } from '../../src/server/db/schema';
import { DESCRIPTION_MAX, listingDescription, listingTitle, TITLE_MAX } from '../../src/shared/listing-seo';

console.log(`Dry run against ${describeTarget(DATABASE_URL)} (read only)`);
const rows = await db.select().from(resources).where(eq(resources.isActive, true)).orderBy(asc(resources.id));
const cats = await db.select({ id: resourceCategories.resourceId, name: categories.name }).from(resourceCategories).innerJoin(categories, eq(categories.id, resourceCategories.categoryId)).orderBy(asc(categories.sortOrder), asc(categories.name));
const cos = await db.select({ id: resourceCounties.resourceId, name: counties.name }).from(resourceCounties).innerJoin(counties, eq(counties.id, resourceCounties.countyId)).orderBy(asc(counties.name));
const seen = new Map<string, number[]>();
let long = 0;
for (const r of rows) {
  const area = { statewide: r.statewide, counties: cos.filter((c) => c.id === r.id) };
  const title = listingTitle(r.name, cats.find((c) => c.id === r.id)?.name, area);
  const description = listingDescription({ ...r, ...area });
  seen.set(title, [...(seen.get(title) ?? []), r.id]);
  if (title.length > TITLE_MAX || description.length > DESCRIPTION_MAX) long++;
  console.log(`#${r.id} ${r.name}\n  T ${title}\n  D ${description}`);
}
const dupes = [...seen].filter(([, ids]) => ids.length > 1);
console.log(`\n${rows.length} listings; ${long} too long; ${dupes.length} repeated titles`);
for (const [t, ids] of dupes) console.log(`  SAME ${ids.map((i) => `#${i}`).join(' ')}: ${t}`);
client.close();
