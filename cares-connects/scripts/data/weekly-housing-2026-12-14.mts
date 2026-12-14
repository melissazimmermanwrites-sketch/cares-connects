/**
 * Weekly listings expansion (2026-12-14): Shelter & Housing (top need in CARES search records,
 * Dec 5 to 14, and the largest Semrush volume for Sacramento housing terms). Each listing meets
 * Melissa's Dec 5 pre-approval: (1) registered nonprofit, religious organization or government
 * program; (2) its own site shows it fits; (3) active in the last three months (2026 copyright or
 * dated 2026 item). Evidence is in internal notes. Contact details come from the org's own site.
 * Most candidate sites could not be fetched this run, so they went to the review sheet instead.
 *
 * Also prints (read-only) any live listing whose text mentions Sacramento Self-Help Housing or its
 * Renters Helpline: the county says that organization has closed.
 *
 * Stops before changing anything if a name, EIN or website domain already exists (live or archived).
 *   npm run data -- scripts/data/weekly-housing-2026-12-14.mts            # dry run
 *   npm run data -- scripts/data/weekly-housing-2026-12-14.mts --apply    # make the changes
 */
import { eq, inArray, like, or } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, counties, discoveries, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: weekly-housing-2026-12-14.mts';
const now = new Date();
const CHECKED = 'Checked Dec 14, 2026 (weekly listings run).';

interface NewListing {
  name: string;
  ein: string | null;
  website: string;
  phone: string | null;
  address: string;
  mission: string;
  services: string;
  notes: string;
  internalNotes: string;
  counties: ('placer' | 'sacramento')[];
  statewide: boolean;
  categories: string[];
  tags: string[];
}

const NEW: NewListing[] = [
  {
    name: 'California Housing Finance Agency (CalHFA Homebuyer Programs)',
    ein: null,
    website: 'https://www.calhfa.ca.gov/homebuyer/programs/',
    phone: '(877) 922-5432',
    address: '500 Capitol Mall, Ste. 1400, Sacramento, CA 95814',
    mission: 'A State of California agency that offers home loans and down payment help to first-time homebuyers with low and moderate incomes.',
    services:
      'Home loans and down payment help for first-time homebuyers, made through CalHFA-approved private lenders. The MyHome Assistance Program is a deferred-payment second loan for the down payment or closing costs: up to 3.5% of the purchase price or appraised value (whichever is less) with an FHA first loan, or up to 3% with a conventional loan. To qualify, you must be a first-time homebuyer, live in the home as your main residence, meet CalHFA income limits and finish a homebuyer education course (online through eHome America for $100, or in person through NeighborWorks or another HUD-approved counseling agency). CalHFA also offers FHA, VA, USDA and conventional first mortgages, and Dream For All for first-generation homebuyers. To start, find a CalHFA-approved loan officer on the CalHFA website.',
    notes: 'CalHFA does not lend to you directly: you apply through a lender on its approved list. Interest rates can change daily.',
    internalNotes: `Source: https://www.calhfa.ca.gov/homebuyer/programs/ (program list, phone, address) and https://cloud.calhfa.ca.gov/homebuyer/programs/myhome.htm (MyHome amounts, eligibility, education course and $100 eHome fee). Registration: State of California agency (ca.gov domain). Active: "© 2026 California Housing Finance Agency" in the footer of both pages (copies retrieved Nov 30 and Dec 12, 2026; the footer also shows a 2025 line). Statewide program, so statewide is set. ${CHECKED}`,
    counties: ['placer', 'sacramento'],
    statewide: true,
    categories: ['shelter-and-housing'],
    tags: ['homebuyer', 'first-time homebuyer', 'down payment assistance', 'home loans', 'homeownership', 'homebuyer education', 'state program', 'government', 'statewide'],
  },
];

function fail(msg: string): never {
  console.error(`STOPPED, nothing changed: ${msg}`);
  client.close();
  process.exit(1);
}
const domain = (u: string | null) => (u ? u.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0].toLowerCase() : '');
const digits = (p: string | null) => (p ?? '').replace(/\D/g, '');

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

for (const n of NEW) {
  if (/—|–/.test(JSON.stringify(n))) fail(`dash character in ${n.name}`);
  if (n.tags.length < 5 || n.tags.length > 12 || n.tags.some((t) => t !== t.toLowerCase())) fail(`tags for ${n.name}`);
}
const all = await db.select({ id: resources.id, name: resources.name, ein: resources.ein, phone: resources.phone, website: resources.website, isActive: resources.isActive }).from(resources);
for (const n of NEW) {
  const hit = all.filter((r) => r.name.toLowerCase() === n.name.toLowerCase() || (n.ein && r.ein === n.ein) || domain(r.website) === domain(n.website));
  if (hit.length) fail(`${n.name} already matches ${JSON.stringify(hit)}`);
  const phoneHit = n.phone ? all.filter((r) => digits(r.phone) === digits(n.phone)) : [];
  for (const p of phoneHit) console.log(`NOTE ${n.name}: shares phone with #${p.id} ${p.name} (${p.isActive ? 'active' : 'archived'})`);
}
const cs = await db.select().from(counties).where(inArray(counties.slug, ['placer', 'sacramento']));
if (cs.length !== 2) fail('county missing');
const slugs = [...new Set(NEW.flatMap((n) => n.categories))];
const cats = await db.select().from(categories).where(inArray(categories.slug, slugs));
if (cats.length !== slugs.length) fail(`category missing: ${slugs.filter((s) => !cats.some((c) => c.slug === s))}`);
const eins = NEW.flatMap((n) => (n.ein ? [n.ein] : []));
const disc = eins.length ? await db.select().from(discoveries).where(inArray(discoveries.ein, eins)) : [];

const sshh = await db
  .select({ id: resources.id, name: resources.name, isActive: resources.isActive })
  .from(resources)
  .where(
    or(
      like(resources.services, '%Self-Help Housing%'),
      like(resources.notes, '%Self-Help Housing%'),
      like(resources.mission, '%Self-Help Housing%'),
      like(resources.services, '%Renters Helpline%'),
      like(resources.notes, '%Renters Helpline%'),
      like(resources.services, '%389-7877%'),
      like(resources.notes, '%389-7877%'),
      like(resources.phone, '%389-7877%'),
    ),
  );
for (const r of sshh) console.log(`SSHH-MENTION #${r.id} ${r.name} (${r.isActive ? 'active' : 'archived'})`);
console.log(`${sshh.length} listings mention Sacramento Self-Help Housing or its Renters Helpline.\n`);

for (const n of NEW) {
  const d = disc.find((x) => x.ein === n.ein);
  console.log(`ADD "${n.name}" (${n.counties.join(', ')}${n.statewide ? ', statewide' : ''}; ${n.categories.join(', ')}; verified)${d ? `; IRS discovery ${d.ein} (${d.status}) -> listed` : ''}`);
  for (const k of ['website', 'phone', 'address', 'mission', 'services', 'notes', 'internalNotes'] as const) console.log(`  ${k}: ${JSON.stringify(n[k])}`);
  console.log(`  tags: ${n.tags.join('; ')}`);
}

if (!apply) {
  console.log(`\n${NEW.length} listings. Dry run only. Re-run with --apply to make these changes.`);
  client.close();
} else {
  await db.transaction(async (tx) => {
    for (const n of NEW) {
      const [row] = await tx
        .insert(resources)
        .values({
          name: n.name,
          ein: n.ein,
          website: n.website,
          phone: n.phone,
          address: n.address,
          mission: n.mission,
          services: n.services,
          notes: n.notes,
          internalNotes: n.internalNotes,
          verificationStatus: 'verified',
          verifiedAt: now,
          isActive: true,
          statewide: n.statewide,
          updatedBy: ACTOR,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: resources.id });
      for (const slug of n.counties) await tx.insert(resourceCounties).values({ resourceId: row.id, countyId: cs.find((c) => c.slug === slug)!.id });
      for (const slug of n.categories) await tx.insert(resourceCategories).values({ resourceId: row.id, categoryId: cats.find((c) => c.slug === slug)!.id });
      for (const [position, name] of n.tags.entries()) {
        let [tag] = await tx.select().from(tags).where(eq(tags.name, name));
        if (!tag) [tag] = await tx.insert(tags).values({ name }).returning();
        await tx.insert(resourceTags).values({ resourceId: row.id, tagId: tag.id, position });
      }
      if (n.ein && disc.some((d) => d.ein === n.ein)) {
        await tx.update(discoveries).set({ status: 'listed', resourceId: row.id, reviewedAt: now, reviewedBy: ACTOR }).where(eq(discoveries.ein, n.ein));
      }
      console.log(`added #${row.id} ${n.name}`);
    }
  });
  console.log('\nDone.');
  client.close();
}
