/**
 * Weekly listings expansion (2026-12-07): new Food listings, mostly Sacramento County (the biggest
 * gap: 9 Sacramento food listings vs 28 in Placer). Each one meets Melissa's Dec 5 pre-approval:
 * (1) registered nonprofit (EIN), religious organization or government program; (2) its own site
 * shows the food help; (3) active in the last three months (2026 copyright or dated 2026 item).
 * Evidence is in each listing's internal notes. Contact details come from the org's own site.
 *
 * Stops before changing anything if a name, EIN or website domain already exists (live or archived).
 * Links matching IRS discovery rows (status listed, resource_id).
 *   npm run data -- scripts/data/weekly-food-2026-12-07.mts            # dry run
 *   npm run data -- scripts/data/weekly-food-2026-12-07.mts --apply    # make the changes
 */
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, counties, discoveries, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: weekly-food-2026-12-07.mts';
const now = new Date();
const CHECKED = 'Checked Dec 7, 2026 (weekly listings run).';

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
  categories: string[];
  tags: string[];
}

const NEW: NewListing[] = [
  {
    name: 'River City Food Bank',
    ein: '911851398',
    website: 'https://rivercityfoodbank.org/get-help/',
    phone: '(916) 446-2627',
    address: '1800 28th St, Sacramento, CA 95816',
    mission: 'A Sacramento food bank working to end hunger in Sacramento County by giving everyone consistent access to healthy food.',
    services:
      'Free groceries at two sites. Midtown (1800 28th St): Tuesday and Thursday, 10:30 AM to 1:30 PM. Arden-Arcade (The Center at St. Matthew\'s, 2300 Edison Ave): Wednesday and Friday, 10:30 AM to 1:30 PM. Any Sacramento County household can get a full set of groceries once a week: dry and canned goods, produce, dairy, protein and bread, plus ready-to-eat items for people without a kitchen. ID helps but is not required, intake questions are optional, and there are no ZIP code limits.',
    notes: 'Bring your own bags or cart. Arden-Arcade gives out numbers each day, so arrive early. Midtown has street parking only. Closed Dec 24, 2026 through Jan 1, 2027.',
    internalNotes: `Source: https://rivercityfoodbank.org/get-help/ (hours, sites) and /about-us/ (no ID or proof of income). Registration: EIN 91-1851398 shown on its own site. Active: 2026 copyright; https://rivercityfoodbank.org/thanksgivingfood2026/ lists Nov 21 and Nov 24, 2026 distributions. ${CHECKED}`,
    counties: ['sacramento'],
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'no id required', 'client choice', 'unhoused', 'families', 'midtown', 'arden-arcade', 'sacramento', 'sacramento county'],
  },
  {
    name: 'Twin Lakes Food Bank',
    ein: '680225605',
    website: 'https://twinlakesfoodbank.org/get-food/',
    phone: '(916) 985-6232',
    address: '327 Montrose Dr, Folsom, CA 95630',
    mission: 'A community food bank serving residents of Folsom, El Dorado Hills and Granite Bay.',
    services:
      'Free groceries Tuesday, Wednesday and Thursday, 9:00 AM to 12:30 PM, plus an evening pickup on the second Monday of the month, 5:30 to 7:00 PM. "Friday Food" runs 10:00 to 11:30 AM while supplies last. For residents of Folsom, El Dorado Hills and Granite Bay. On your first visit, bring a photo ID for each household member and proof of address dated within 60 days (a photo on your phone is fine). One bag of USDA groceries is available without ID. Pantry on Wheels delivers to seniors and people with limited mobility.',
    notes: 'Park in the first three rows of the Mount Olive Lutheran Church lot across the street. Closed Dec 21 through Jan 2.',
    internalNotes: `Source: https://twinlakesfoodbank.org/get-food/ (hours, service area, ID rules). Registration: EIN 68-0225605 on its own site and GuideStar. Active: 2026 copyright and 2026 holiday closures listed on the Get Food page. Placer included because it serves Granite Bay. ${CHECKED}`,
    counties: ['sacramento', 'placer'],
    categories: ['food', 'aging-adult'],
    tags: ['food pantry', 'free groceries', 'seniors', 'home delivery', 'families', 'folsom', 'granite bay', 'el dorado hills', 'sacramento county', 'placer county'],
  },
  {
    name: 'Carmichael Presbyterian Church (Food Closet)',
    ein: null,
    website: 'https://carmichaelpres.org/community-care/',
    phone: '(916) 486-9081',
    address: '5645 Marconi Ave, Carmichael, CA 95608',
    mission: 'A Carmichael church that runs a free food closet and a monthly free supper for neighbors in need.',
    services:
      'Free groceries on Monday, Tuesday and Thursday, 1:30 to 2:00 PM, and Thursday evening, 6:00 to 7:00 PM. Drive or walk up and show a photo ID; no need to call ahead. Supper on Saturday: a free sit-down hot meal on the third Saturday of each month at 4:00 PM, open to anyone who wants a hot meal.',
    notes: 'A photo ID is required for groceries. Enter from Myrtle Lane (off Marconi Ave) or Presbyterian Lane (off Robertson Ave). Closed on holidays.',
    internalNotes: `Source: https://carmichaelpres.org/community-care/ (food closet hours, photo ID, Supper on Saturday). Registration: religious organization (church). Active: 2026 copyright; parish notes PDF dated Aug 2, 2026. ${CHECKED}`,
    counties: ['sacramento'],
    categories: ['food'],
    tags: ['food pantry', 'food closet', 'free groceries', 'hot meals', 'faith-based', 'church', 'photo id required', 'carmichael', 'sacramento county'],
  },
  {
    name: 'Twin Rivers Unified School District (Highlands High School Food Distribution)',
    ein: null,
    website: 'https://www.trusd.net/__catapult_pages/de5119a5-817b-435a-aabc-8548d733e14f/Food-Distribution.html',
    phone: '(916) 456-1980',
    address: '6601 Guthrie St, North Highlands, CA 95660',
    mission: 'The public school district for North Sacramento, Del Paso Heights, North Highlands, Rio Linda and nearby areas, which runs a community food distribution with Sacramento Food Bank & Family Services.',
    services:
      'Free groceries on the 2nd and 4th Thursday of each month, 3:45 to 5:15 PM, in the S-Building at Highlands High School. Open to families and individuals who meet the income guidelines on the district page. On your first visit, register in Room S105 and fill out an intake form. Bring an ID and reusable bags or a cart. Students can also ask their school\'s District Community Liaison about weekend and holiday food boxes.',
    notes: 'Enter from Don Julio Blvd near the Sports Complex. Dates can change around holidays, so call (916) 456-1980 or 211 to confirm.',
    internalNotes: `Source: https://www.trusd.net/...Food-Distribution.html (schedule, income guidelines, Room S105). Phone is Sacramento Food Bank & Family Services (partner), as given on the page; district FACE office (916) 566-1788. Registration: government (public school district; trusd.net is not .gov). Active: 2026 copyright and a 2026 schedule through Dec 10, 2026. ${CHECKED}`,
    counties: ['sacramento'],
    categories: ['food'],
    tags: ['food distribution', 'free groceries', 'families', 'students', 'school district', 'government', 'north highlands', 'sacramento county'],
  },
  {
    name: 'South County Services (Food Programs)',
    ein: '942321411',
    website: 'https://www.southcountyservice.com/services/emergency_food',
    phone: '(209) 745-9174',
    address: '200 New Hope Rd, Galt, CA 95632',
    mission: 'A community nonprofit, founded in 1975, that helps people in southern Sacramento County and the Delta with food and other basic needs.',
    services:
      'Emergency food once a month, picked up at the Galt office (200 New Hope Rd, behind River City Church) during office hours: Monday, Wednesday and Friday, 8:30 AM to 4:30 PM, closed noon to 1 PM. Free USDA food every Thursday, 7:30 to 10:00 AM, at 14177 Market St, Walnut Grove. Seniors 60 and older can get a monthly food box; call to register.',
    notes: 'Serves Galt, Herald, Elk Grove, south Sacramento and the Delta (Isleton, Walnut Grove, Courtland). Call before going, since hours change around holidays.',
    internalNotes: `Source: https://www.southcountyservice.com/services/emergency_food, /services/free_food_distrobution, /services/senior_food_box. Registration: own site shows 501(c)(3), Federal ID 94-2321411, state corp 73007248. Active: free food distribution page posts "closed December 24 to 31, 2026"; home calendar shows Nov 2026 schedule. Emergency food section says 8:30 to 5:00; office hours list says 8:30 to 4:30, so services use the office hours. ${CHECKED}`,
    counties: ['sacramento'],
    categories: ['food', 'aging-adult'],
    tags: ['food pantry', 'free groceries', 'usda food', 'senior food box', 'seniors', 'families', 'galt', 'walnut grove', 'delta', 'sacramento county'],
  },
  {
    name: 'South Sacramento Interfaith Partnership (SSIP Food Closet)',
    ein: '237070165',
    website: 'https://www.ssipfoodcloset.org/',
    phone: '(916) 428-5290',
    address: '5625 24th St, Sacramento, CA 95822',
    mission: 'An interfaith food closet in south Sacramento that gives free groceries to any person or family in need.',
    services: 'Free groceries Monday to Friday, 9:00 to 11:30 AM. Any person or family who comes is served. Enter from Fruitridge Road; parking is available.',
    notes: 'Closed on major holidays; the website lists the closure dates.',
    internalNotes: `Source: https://www.ssipfoodcloset.org/ ("Any person or family coming to the SSIP Food Closet will be served"; hours). Registration: EIN 23-7070165 (ProPublica, FY2025 990 filed May 2026). Active: September 2026 newsletter and 2026 holiday closure list on the home page. ${CHECKED}`,
    counties: ['sacramento'],
    categories: ['food'],
    tags: ['food pantry', 'food closet', 'free groceries', 'interfaith', 'faith-based', 'families', 'south sacramento', 'sacramento county'],
  },
  {
    name: 'Sunshine Food Pantry and Resource Center',
    ein: '882329114',
    website: 'https://sunshinefoodpantrygalt.org/',
    phone: null,
    address: '220 6th St, Galt, CA 95632',
    mission: 'A Galt nonprofit food pantry, started at Galt United Methodist Church, that gives free food to neighbors in need.',
    services: 'Free food on the 2nd and 4th Thursday of every month, 8:00 to 11:00 AM, in the social hall at Galt United Methodist Church, 220 6th St.',
    notes: 'The pantry does not list a phone number; check the website for updates.',
    internalNotes: `Source: https://sunshinefoodpantrygalt.org/ (hours, address). Registration: EIN 88-2329114 (ProPublica, exemption Oct 2022). Active: "Copyright 2026" on its site. No phone on its own site, so left blank. ${CHECKED}`,
    counties: ['sacramento'],
    categories: ['food'],
    tags: ['food pantry', 'free groceries', 'faith-based', 'church', 'families', 'galt', 'sacramento county'],
  },
  {
    name: 'Common Ground Covenant Church (Common Table Food Distribution)',
    ein: null,
    website: 'https://commongroundcov.org/common-table/',
    phone: '(916) 689-3010',
    address: '8355 Arroyo Vista Dr, Sacramento, CA 95823',
    mission: 'A south Sacramento church that runs Common Table, a free weekly grocery distribution for the neighborhood.',
    services: 'Free groceries every Saturday, 8:00 to 11:30 AM: fresh fruits and vegetables, bread, meat, dairy, and canned and dry goods, with vegetarian and halal options. All are welcome.',
    notes: 'The mix of groceries changes from week to week.',
    internalNotes: `Source: https://commongroundcov.org/common-table/ (Saturday hours, grocery mix). Registration: religious organization (church). Active: "© 2026 Common Ground Covenant Church". ${CHECKED}`,
    counties: ['sacramento'],
    categories: ['food'],
    tags: ['food distribution', 'free groceries', 'fresh produce', 'halal', 'vegetarian', 'faith-based', 'church', 'families', 'south sacramento', 'sacramento county'],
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
const disc = await db.select().from(discoveries).where(inArray(discoveries.ein, eins));

for (const n of NEW) {
  const d = disc.find((x) => x.ein === n.ein);
  console.log(`ADD "${n.name}" (${n.counties.join(', ')}; ${n.categories.join(', ')}; verified)${d ? `; IRS discovery ${d.ein} (${d.status}) -> listed` : ''}`);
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
