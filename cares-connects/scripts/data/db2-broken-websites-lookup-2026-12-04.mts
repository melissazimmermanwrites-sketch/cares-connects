/**
 * Read-only lookup (2026-12-04), to-do DB2: the live record for every listing whose website
 * Semrush's Dec 4 site audit reported as a broken external link, plus any other listing that
 * uses one of the same addresses. Changes nothing, with or without --apply.
 *   npm run data -- scripts/data/db2-broken-websites-lookup-2026-12-04.mts
 */
import { eq, inArray, like, or } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, resourceCategories, resources } from '../../src/server/db/schema';

const IDS = [69, 33, 102, 434, 232, 524, 171, 331];
const HOSTS = [
  'bgmh.org',
  'abilitytools.org',
  'chapa-de.org/medical-care/substance-use-disorders-help',
  'wellspacehealth.org/location/outpatient-south-strategies-for-change',
  'mutualassistance.org',
  'celebrationfamilyworshipcenter.com',
  'placer.ca.gov/508',
  'dhs.saccounty.gov/BHS/Pages/Mental-Health-Services',
];

console.log(`Read-only lookup against ${describeTarget(DATABASE_URL)}\n`);
const rows = await db
  .select({
    id: resources.id,
    name: resources.name,
    isActive: resources.isActive,
    website: resources.website,
    phone: resources.phone,
    address: resources.address,
    services: resources.services,
    notes: resources.notes,
    internalNotes: resources.internalNotes,
    verificationStatus: resources.verificationStatus,
    verifiedAt: resources.verifiedAt,
  })
  .from(resources)
  .where(or(inArray(resources.id, IDS), ...HOSTS.map((h) => like(resources.website, `%${h}%`))))
  .orderBy(resources.id);
const cats = await db
  .select({ resourceId: resourceCategories.resourceId, name: categories.name })
  .from(resourceCategories)
  .innerJoin(categories, eq(categories.id, resourceCategories.categoryId))
  .where(inArray(resourceCategories.resourceId, rows.map((r) => r.id)));
const out = rows.map((r) => ({ ...r, categories: cats.filter((c) => c.resourceId === r.id).map((c) => c.name) }));
for (const r of out) console.log(`#${r.id} ${r.isActive ? '' : '(archived) '}${r.name} | ${r.website} | ${r.phone}`);
console.log(`\nLOOKUP_JSON ${JSON.stringify(out)}`);
console.log('\nRead-only: nothing changed.');
client.close();
