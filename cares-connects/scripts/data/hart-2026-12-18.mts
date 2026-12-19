/**
 * HART listings (2026-12-18), approved by Melissa on Dec 18: one listing per city HART (Homeless
 * Assistance Resource Team). Each HART is its own nonprofit with its own EIN, phone and programs,
 * so they are separate listings, all tagged "hart". Facts come from each HART's own home page
 * (its other pages could not be fetched). Elk Grove and Rancho Cordova are Needs Verification:
 * their phone numbers come from City pages, not their own sites.
 *
 * Stops before changing anything if a name, EIN or website domain already exists (live or archived).
 * Links matching IRS discovery rows (status listed, resource_id).
 *   npm run data -- scripts/data/hart-2026-12-18.mts            # dry run
 *   npm run data -- scripts/data/hart-2026-12-18.mts --apply    # make the changes
 */
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, counties, discoveries, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: hart-2026-12-18.mts';
const now = new Date();
const CHECKED = 'Checked Dec 18, 2026. Added at the request of Melissa (Dec 18).';

interface NewListing {
  name: string;
  ein: string | null;
  website: string;
  phone: string | null;
  address: string | null;
  mission: string;
  services: string;
  notes: string;
  internalNotes: string;
  counties: ('placer' | 'sacramento')[];
  statewide: boolean;
  status: 'verified' | 'needs_verification';
  categories: string[];
  tags: string[];
}

const NEW: NewListing[] = [
  {
    name: 'Citrus Heights HART (Homeless Assistance Resource Team)',
    ein: '812056349',
    website: 'https://citrusheightshart.org/',
    phone: '(916) 698-9598',
    address: '8095 Greenback Ln, Suite D, Citrus Heights, CA 95610',
    mission: 'A volunteer-run Citrus Heights nonprofit that helps neighbors who are homeless, or about to lose their home, get back to stable housing.',
    services:
      'Winter Sanctuary: overnight shelter on cold winter nights for people experiencing homelessness. Navigator Program: community health workers help people experiencing homelessness in Citrus Heights connect with housing, health care and social services; call a navigator at (916) 698-9598 or (916) 413-0053. Rental assistance: short-term help for Citrus Heights households at risk of losing their home after an unexpected hardship. HART can also point you to local food, health care and warming centers.',
    notes: 'Winter Sanctuary dates and sites change each year, so call a navigator or 2-1-1 to find out what is open.',
    internalNotes: `Source: https://citrusheightshart.org/ (home page: Winter Sanctuary, Navigator Program with both navigator phones, rental assistance program named in a testimonial, footer address). Rental assistance description: Big Day of Giving profile (bigdayofgiving.org/organization/CitrusHeightsHART), which also gives main line 916-536-9267 and EIN 81-2056349. Registration: EIN 81-2056349 (IRS discovery). Active: "© 2026 Citrus Heights HART"; page modified Dec 1, 2026. Programs, contact and winter pages could not be fetched (permission prompt), so this winter's dates are not confirmed. ${CHECKED}`,
    counties: ['sacramento'],
    statewide: false,
    status: 'verified',
    categories: ['shelter-and-housing', 'financial-aid'],
    tags: ['hart', 'homeless assistance resource team', 'winter shelter', 'homeless navigation', 'rental assistance', 'homelessness', 'volunteers', 'citrus heights', 'sacramento county'],
  },
  {
    name: 'HART of Folsom (Homeless Assistance Resource Team)',
    ein: '822259843',
    website: 'https://www.hartoffolsom.org/',
    phone: '(916) 805-9746',
    address: null,
    mission: 'A volunteer-led Folsom nonprofit that helps people experiencing homelessness in Folsom move toward self-sufficiency and lasting independence.',
    services:
      'Folsom Winter Shelter: January 3 to February 28, 2027, its 10th winter. Student Village: emergency housing for unhoused single female college students, with a private studio (kitchen and bathroom) for up to six months, about a 15-minute walk from Folsom Lake College, plus a mentor and case management; apply by emailing the housing intake coordinator at sandy@hartoffolsom.org. HART also offers referrals and supportive services for people experiencing homelessness in Folsom. Call (916) 805-9746 or email info@hartoffolsom.org.',
    notes: 'Call before you go to the winter shelter to ask how to get a bed. Mailing address: PO Box 6327, Folsom, CA 95763.',
    internalNotes: `Source: https://www.hartoffolsom.org/ (home page: Folsom Winter Shelter Jan 3 to Feb 28, 2027, "10th year in a row"; Student Village details and intake email; phone 916.805.9746; info@hartoffolsom.org; PO Box). Registration: "501(c)(3) · EIN 82-2259843" in its footer. Active: "© 2026 HART of Folsom" and the 2027 shelter dates. Winter shelter, referral and contact pages could not be fetched (permission prompt), so shelter nights, site and intake are not confirmed. No street address shown, so address left blank. ${CHECKED}`,
    counties: ['sacramento'],
    statewide: false,
    status: 'verified',
    categories: ['shelter-and-housing'],
    tags: ['hart', 'homeless assistance resource team', 'winter shelter', 'transitional housing', 'college students', 'women', 'homelessness', 'folsom', 'sacramento county'],
  },
  {
    name: 'Elk Grove HART (Homeless Assistance Resource Team)',
    ein: '464162394',
    website: 'https://elkgrovehart.org/',
    phone: '(916) 623-5858',
    address: null,
    mission: 'An Elk Grove nonprofit that provides supportive housing to people experiencing homelessness in Elk Grove, with guidance toward self-sufficiency.',
    services:
      'Supportive housing for people experiencing homelessness in Elk Grove, with guidance toward stable housing and income. HART works with the City of Elk Grove, Legal Services of Northern California and the Elk Grove Food Bank.',
    notes: 'Call ahead to ask whether there is room and how referrals work.',
    internalNotes: `Source: https://elkgrovehart.org/ (home page: "provides supportive housing to the homeless of Elk Grove and guidance to self-sustainability"; partners City of Elk Grove, LSNC, Elk Grove Food Bank; "Tax ID# 46-4162394"; news post "Spring Accomplishments" dated Oct 13, 2026; "© 2026 Elk Grove HART"). Phone (916) 623-5858 is from the City of Elk Grove "Free Meals and Necessities" page (elkgrovecity.org/homelessness-elk-grove/resources-homeless, undated), not HART's own site, so set to Needs Verification until confirmed. The City page says HART runs transition houses (Grace, Meadow, Sun Sprite, Moon Creek) with the City and Sacramento Self-Help Housing, which has since closed. Services, contact and history pages could not be fetched (permission prompt). ${CHECKED}`,
    counties: ['sacramento'],
    statewide: false,
    status: 'needs_verification',
    categories: ['shelter-and-housing'],
    tags: ['hart', 'homeless assistance resource team', 'supportive housing', 'transitional housing', 'homelessness', 'elk grove', 'sacramento county'],
  },
  {
    name: 'Rancho Cordova HART (Homeless Assistance Resource Team)',
    ein: '611799533',
    website: 'https://www.ranchocordovahart.org/',
    phone: null,
    address: '10009 Folsom Blvd, Suite 100, Sacramento, CA 95827',
    mission: 'A group of organizations, businesses and people in Rancho Cordova who help neighbors without a home.',
    services:
      'Winter Sanctuary for people experiencing homelessness in Rancho Cordova, with an intake site at 10009 Folsom Blvd, Suite 100. To reach HART, use the chat button on its website.',
    notes: 'Check the website or call 2-1-1 before you go, since winter dates change each year. The City of Rancho Cordova homeless navigator line is (916) 851-8770.',
    internalNotes: `Source: https://www.ranchocordovahart.org/ (only a stored copy of unknown date could be read: Winter Sanctuary, intake site 10009 Folsom Blvd Ste 100, "Let's Chat" button, no phone, email or EIN, next volunteer meeting "November 14th" with no year). City of Rancho Cordova pages (cityofranchocordova.org addressing-homelessness, ranchocordovapd.com homeless outreach team) say the City funds HART's annual Winter Shelter and give the navigator line 916.851.8770. Registration: EIN 61-1799533 (IRS discovery). Active presence not confirmed (no 2026 date seen), so set to Needs Verification. ${CHECKED}`,
    counties: ['sacramento'],
    statewide: false,
    status: 'needs_verification',
    categories: ['shelter-and-housing'],
    tags: ['hart', 'homeless assistance resource team', 'winter shelter', 'homelessness', 'volunteers', 'rancho cordova', 'sacramento county'],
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

for (const n of NEW) {
  const d = disc.find((x) => x.ein === n.ein);
  console.log(`ADD "${n.name}" (${n.counties.join(', ')}${n.statewide ? ', statewide' : ''}; ${n.categories.join(', ')}; ${n.status})${d ? `; IRS discovery ${d.ein} (${d.status}) -> listed` : ''}`);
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
          verificationStatus: n.status,
          verifiedAt: n.status === 'verified' ? now : null,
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
