/**
 * Review sheet approvals (2026-12-18): Melissa's decisions on "CARES weekly additions review
 * 2026-12-14". Adds 9 listings and adds Shelter & Housing (plus tags) to #313 Rebuilding Together
 * Sacramento. Skipped per her decisions: Placer ASOC transitional housing, Sacramento Self-Help Housing.
 * Sierra Community House is Placer only (her call); its site shows food and victim support but no
 * housing program, so it is not put in Shelter & Housing.
 * Stops on a name, EIN or exact website match; a shared website domain (common for government and
 * school programs) is printed as a NOTE to check in the dry run.
 *   npm run data -- scripts/data/w2-approvals-2026-12-18.mts            # dry run
 *   npm run data -- scripts/data/w2-approvals-2026-12-18.mts --apply    # make the changes
 */
import { and, eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, counties, discoveries, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: w2-approvals-2026-12-18.mts';
const now = new Date();
const CHECKED = 'Checked Dec 18, 2026. Approved by Melissa on the 2026-12-14 review sheet (Dec 18).';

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
  sharedDomainOk?: boolean;
  categories: string[];
  tags: string[];
}

const NEW: NewListing[] = [
  {
    name: 'City of Sacramento (Tenant Protection Program)',
    ein: null,
    website: 'https://www.cityofsacramento.gov/community-development/code-compliance/rental-info-hub/tenant-protection-program',
    phone: '(916) 808-8121',
    address: '300 Richards Blvd, 3rd Floor, Sacramento, CA 95811',
    mission: 'The City of Sacramento program that limits yearly rent increases and protects longer-term tenants from evictions without a legal reason, for most apartments in city limits.',
    services:
      'Rent increase limits: for most multifamily rentals in Sacramento city limits, rent can go up no more than 8.6% a year starting July 1, 2026 (5% plus inflation), and only once every 12 months. Eviction protection: once you have lived in your home for 12 months, your landlord needs a legal reason (just cause) to end your tenancy. If you think your landlord broke these rules, fill out the Tenant Questionnaire on the City website or call (916) 808-8121. The program cannot give legal advice, but its resources page lists free legal help.',
    notes: 'Email tpp@cityofsacramento.org. Not every rental is covered, so ask the program if you are not sure about yours.',
    internalNotes: `Source: City notice "2026 Annual Rent Adjustment Maximum Rate" (cityofsacramento.gov/content/dam/portal/cdd/Code-Compliance/TPP/2026-TPP-Max-Increase-Notice.pdf: 8.6% from Jul 1, 2026, 5% plus CPI, once every 12 months, phone, email, 300 Richards Blvd 3rd Floor); TPP page and Tenants page (just cause after 12 months, Tenant Questionnaire; copies retrieved Dec 8 to 10, 2026); resources page (no legal advice). Registration: City of Sacramento (.gov). Active presence: no item dated in the last three months (newest is the Jul 1, 2026 rate); added on Melissa's approval. ${CHECKED}`,
    counties: ['sacramento'],
    statewide: false,
    status: 'verified',
    categories: ['shelter-and-housing', 'legal'],
    tags: ['tenant rights', 'rent increase limits', 'eviction protection', 'just cause', 'renters', 'government', 'city of sacramento', 'sacramento county'],
  },
  {
    name: 'NeighborWorks Sacramento Homeownership Center',
    ein: '680118032',
    website: 'https://nwsacramento.org/counseling-services/',
    phone: '(916) 452-5356',
    address: '2411 Alhambra Blvd, Suite 200, Sacramento, CA 95817',
    mission: 'A HUD-certified nonprofit housing counseling agency that helps Sacramento-area residents rent, buy and keep a home.',
    services:
      'Free housing counseling from HUD-certified counselors: pre-purchase counseling with an action plan and free follow-up sessions, rental counseling (including renting versus buying and urgent rental needs), post-purchase counseling, foreclosure counseling, and reverse mortgage (HECM) counseling for homeowners 62 and older. Homebuyer education: free workshops on buying a home, renting, down payment assistance and energy efficiency, plus phone appointments in English or Spanish to finish the CalHFA homebuyer education requirement after the eHome online course. Book through the counseling page or call. Open 9 AM to 5 PM.',
    notes: 'SHRA homebuyer assistance requires an eight-hour, in-person homebuyer education class from a HUD-approved agency like this one.',
    internalNotes: `Source: https://nwsacramento.org (address, phone, hours, "A Registered 501(c)(3) non-profit organization"), /counseling-services/ (HUD certification, free counseling types, HECM 62 and older; page modified Jun 11, 2026), /workshops-and-events/ (workshop topics; newest event Aug 19, 2026), neighborworkssacramento.setmore.com (CalHFA eHome phone appointments, English and Spanish), shra.org/homebuyer-education (eight-hour in-person class requirement). Legal name Sacramento Neighborhood Housing Services Inc. Registration: EIN 68-0118032 (IRS discovery); CRMLA 417-0042, NMLS 244608. Email on site uses nwsac.org, a different domain, so left out. Added on Melissa's approval (she asked for housing counseling and homebuyer education tags). ${CHECKED}`,
    counties: ['sacramento'],
    statewide: false,
    status: 'verified',
    categories: ['shelter-and-housing'],
    tags: ['housing counseling', 'homebuyer education', 'first-time homebuyer', 'foreclosure prevention', 'reverse mortgage', 'rental counseling', 'economic education', 'hud-approved', 'sacramento', 'sacramento county'],
  },
  {
    name: 'City of Elk Grove (Year-Round Homeless Shelter)',
    ein: null,
    website: 'https://elkgrove.gov/homelessness-elk-grove/elk-grove-homeless-shelter',
    phone: '(916) 588-0304',
    address: '9499 East Stockton Blvd, Elk Grove, CA 95624',
    mission: 'The City of Elk Grove year-round shelter, run with The Gathering Inn, for adults experiencing homelessness who live in or have ties to Elk Grove.',
    services:
      'Shelter with wrap-around services for up to 35 adults, at a temporary site at Calvary Christian Center, 9499 East Stockton Blvd. Referral only: there is no walk-up or drop-in access, and guests are vetted by the City Homeless Services Navigators. Elk Grove residents and people with a connection to Elk Grove come first. To ask about a bed, call the Homeless Navigation Hotline at (916) 588-0304.',
    notes: 'The shelter does not take walk-ins, so call the hotline first. The City is planning a permanent shelter on Survey Road.',
    internalNotes: `Source: https://elkgrove.gov/homelessness-elk-grove/elk-grove-homeless-shelter (up to 35 residents, Calvary Christian Center, "could operate through October 2028", dashboard "since January 2026: 62 unique guests"; © 2026) and /future-homeless-shelter (operated with The Gathering Inn since November 2024 at 9499 East Stockton Blvd; referral only, no walk-up; Elk Grove connection; Survey Road site approved Feb 11, 2026). Hotline (916) 588-0304 from the Housing page FAQ. Registration: City of Elk Grove (.gov). Older stored pages said pets allowed and 180-day stays; not repeated since the current pages were not read in full. ZIP 95624 assumed for East Stockton Blvd; check. Added on Melissa's approval. ${CHECKED}`,
    counties: ['sacramento'],
    statewide: false,
    status: 'verified',
    categories: ['shelter-and-housing'],
    tags: ['emergency shelter', 'homeless shelter', 'referral only', 'adults', 'government', 'elk grove', 'sacramento county'],
  },
  {
    name: 'Sacramento County Behavioral Health Services (HEART, Homeless Engagement and Response Team)',
    ein: null,
    website: 'https://dhs.saccounty.gov/us/en/behavioral-health/behavioral-health-services/entry-point/homeless-engagement-and-response-team.html',
    phone: null,
    address: null,
    mission: 'A Sacramento County outreach team that meets people experiencing homelessness where they are and connects them to mental health and substance use treatment, medical care and shelter.',
    services:
      'Street and shelter outreach for people experiencing homelessness, including people who are chronically homeless or living with a serious mental illness or a substance use disorder. HEART connects people to mental health and substance use treatment, medical care (including Medi-Cal), and shelter and housing navigation, and it manages referrals to Behavioral Health Bridge Housing beds. Anyone can make a referral, including community members, 2-1-1 and case managers; people are assessed based on level of need.',
    notes: 'The HEART page does not list a phone number. To ask for outreach for yourself or someone else, call 2-1-1 and ask about a HEART referral.',
    internalNotes: `Source: the HEART page on dhs.saccounty.gov (field and shelter outreach, referrals to shelter and housing navigation, manages all BHBH interim housing bed referrals, referral sources include community members, 211 and case managers, assessed by level of need). Registration: Sacramento County (.gov). No phone, date or copyright on the page; a HEART flyer dated Aug 11, 2025 exists (dhs.saccounty.gov/BHS/Documents/Provider-Forms/Referral-Forms/HEART_Flyer_V5_8.11.25.pdf, not read). Added on Melissa's approval. ${CHECKED}`,
    counties: ['sacramento'],
    statewide: false,
    status: 'verified',
    categories: ['shelter-and-housing', 'mental-health', 'substance-abuse-and-recovery'],
    tags: ['homeless outreach', 'street outreach', 'mental health', 'substance use', 'bridge housing', 'government', 'sacramento county'],
  },
  {
    name: 'Sierra Community House',
    ein: '942985554',
    website: 'https://sierracommunityhouse.org/',
    phone: '(530) 546-0952',
    address: '265 Bear St, Kings Beach, CA 96143',
    mission: 'A North Lake Tahoe and Truckee nonprofit that offers free food, crisis support for survivors of violence, legal help and family support.',
    services:
      'Free food: a walk-up distribution every Wednesday, 2:30 to 4 PM, at the Kings Beach office (265 Bear St). All are welcome, and no proof of income, ID or other documents is needed. Each household can go to one distribution a week; the others are in Truckee on Tuesdays and Incline Village on Thursdays. Victim support: crisis intervention and support for survivors of domestic violence, with a 24-hour helpline at (800) 736-1060. Also legal assistance, immigration services and family support. The Kings Beach office is open Monday to Friday, 9 AM to 5 PM.',
    notes: 'Check the website for holiday closures before you go.',
    internalNotes: `Source: https://sierracommunityhouse.org/ (programs, food schedule and no-documents rule, Kings Beach office hours, phones, "FEDERAL TAX ID: 94-2985554", 501(c)(3) statement; events Dec 22, 2026 and 2027; "2026 Year-End Appeal"). Placer only, per Melissa (Dec 18); its Truckee and Incline offices are outside our two counties. Not put in Shelter & Housing: the home page lists no housing or rental program (its rental and utility assistance counter reads $0); the 2025 Sierra Sun article about rental assistance could not be confirmed. Also on the 2026-12-07 review sheet (food row). ${CHECKED}`,
    counties: ['placer'],
    statewide: false,
    status: 'verified',
    categories: ['food', 'domestic-violence-ipv'],
    tags: ['food pantry', 'free groceries', 'no id required', 'domestic violence', 'crisis line', 'legal aid', 'immigration help', 'family support', 'kings beach', 'north lake tahoe', 'placer county'],
  },
  {
    name: 'Sacramento City Unified School District (Homeless Education Services)',
    ein: null,
    website: 'https://www.scusd.edu/homeless-education-services2',
    phone: '(916) 643-2450',
    address: '5735 47th Ave, Sacramento, CA 95824',
    mission: 'The Sacramento City Unified School District office that helps students experiencing homelessness enroll, attend and succeed in school.',
    services:
      'Help for students and families who lose their housing, including families in shelters, motels, cars or parks, or staying with others because of a lost home or money problems. Students have the right to enroll in school right away, even without records. Families can report a housing change through the district online housing survey, and the office shares referral lists for shelters, family and youth services, domestic violence help, affordable housing and tenant rights. Call (916) 643-2450 or email homeless-services@scusd.edu.',
    notes: 'For students in Sacramento City Unified schools. Students in other districts can ask their own district homeless liaison.',
    internalNotes: `Source: https://www.scusd.edu/homeless-education-services2 (office, rights, housing survey, phone and email verbatim; referral lists and district address from the page summary; page published Jul 31, 2025). Registration: public school district. Shares scusd.edu with #329. Added on Melissa's approval (cross-post to Education, tag students and youth). ${CHECKED}`,
    counties: ['sacramento'],
    statewide: false,
    status: 'verified',
    sharedDomainOk: true,
    categories: ['shelter-and-housing', 'education'],
    tags: ['students', 'youth', 'homeless students', 'school enrollment', 'families', 'school district', 'government', 'sacramento', 'sacramento county'],
  },
  {
    name: 'Sacramento County Office of Education (Project Teach Homeless Services)',
    ein: null,
    website: 'https://www.scoe.net/programs/Youth--Family-Support/Homeless-Services-Project-Teach/',
    phone: '(916) 228-2500',
    address: null,
    mission: 'A Sacramento County Office of Education program that helps children and youth experiencing homelessness enroll and succeed in school.',
    services:
      'Help for children and youth who lack a fixed, regular and adequate place to sleep at night: school enrollment and attendance support, school transportation resources, school supplies, school meals, and referrals to health, dental, mental health, food, shelter and clothing resources. Project Teach also does shelter outreach and runs a College Initiative with Lutheran Social Services of Northern California for students ages 18 to 24 at local colleges who are homeless, pregnant or parenting. Parents and guardians can start with their school district homeless liaison; the Project Teach page lists them.',
    notes: 'The phone number is the Sacramento County Office of Education front office.',
    internalNotes: `Source: https://www.scoe.net/programs/Youth--Family-Support/Homeless-Services-Project-Teach/ and /About-Project-Teach/ (services, McKinney-Vento definition, College Initiative with LSS, shelter outreach, liaison list, front office (916) 228-2500, PO Box 269003 mailing address). Registration: county office of education. Footer copyright 2024, no recent date. Shares scoe.net with #347. Added on Melissa's approval (cross-post to Education, tag students and youth). ${CHECKED}`,
    counties: ['sacramento'],
    statewide: false,
    status: 'verified',
    sharedDomainOk: true,
    categories: ['shelter-and-housing', 'education'],
    tags: ['students', 'youth', 'homeless students', 'school enrollment', 'college students', 'government', 'sacramento county'],
  },
  {
    name: 'Loomis Union School District (Homeless and Foster Youth Liaison)',
    ein: null,
    website: 'https://www.loomis-usd.k12.ca.us/homeless-and-foster-youth-liaison-a',
    phone: '(916) 652-1811 ext. 110',
    address: '3290 Humphrey Rd, Loomis, CA 95650',
    mission: 'The Loomis Union School District liaison who helps students experiencing homelessness and foster youth stay in school.',
    services:
      'Support for Loomis Union students who are homeless, including students in shelters, motels or staying with others because of a lost home, and for foster youth. Call the district Homeless and Foster Youth Liaison at (916) 652-1811 ext. 110. The district page has a student needs survey and a Placer County resource list, and the district is part of the Placer County Homeless Network.',
    notes: 'For students in Loomis Union schools. The main district line is (916) 652-1800.',
    internalNotes: `Source: https://www.loomis-usd.k12.ca.us/homeless-and-foster-youth-liaison-a (canonical loomisk8.org; liaison Amy Nash, Assistant Superintendent of Educational Services, ext. 110; Placer County Homeless Network; student needs survey; "Contents © 2026"; district address and main line). The email shown (anash@) and its link (bmeyer@) disagree, so no email used. Registration: public school district. First of a planned batch of district homeless liaisons (Melissa approved the approach, Dec 18). ${CHECKED}`,
    counties: ['placer'],
    statewide: false,
    status: 'verified',
    categories: ['education', 'shelter-and-housing', 'foster-youth'],
    tags: ['students', 'youth', 'homeless students', 'foster youth', 'school district', 'government', 'loomis', 'placer county'],
  },
  {
    name: 'Victory Village (Veteran Services, Auburn)',
    ein: null,
    website: 'https://www.vvvets.org/about-us/',
    phone: '(209) 223-2286',
    address: null,
    mission: 'A nonprofit serving veterans and their families in the Sierra Nevada foothills, with an Auburn office that offers financial assistance and case management.',
    services:
      'At its Auburn office (opened in 2022): financial assistance and case management for veterans and their families. Each veteran is evaluated and builds a service plan to work through barriers to housing, employment, family reunification and other needs. Victory Village also helps veterans navigate VA services and connect with local social services. In Jackson (Amador County), its facility houses homeless veterans and their families at low or no cost. Call (209) 223-2286 or email info@vvvets.org.',
    notes: 'Ask for the Auburn office when you call.',
    internalNotes: `Source: https://www.vvvets.org/about-us/ and /contact-us/ (two offices, Jackson and Auburn; Auburn financial assistance and case management; 140 veterans served; SSVF for Placer and Nevada counties; only phone 209-223-2286; info@vvvets.org; "Victory Village, Inc. (VV) is a 501(c)3 non-profit"; filings via the CA Attorney General registry). Auburn street address and phone not on its site: a Jan 2024 Placer housing guide lists 11990 Heritage Oak, Auburn, 530-900-1717 (not used). Benevity lists EIN 32-0380137 (not used; not on its site). Needs Verification: footer "Copyright 2011 - 2025", page modified May 23, 2025, no 2026 date. Added on Melissa's approval; she supplied the URL and About text. ${CHECKED}`,
    counties: ['placer'],
    statewide: false,
    status: 'needs_verification',
    categories: ['veterans', 'shelter-and-housing', 'financial-aid'],
    tags: ['veterans', 'veteran families', 'case management', 'financial assistance', 'housing help', 'homelessness prevention', 'auburn', 'placer county'],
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
  const url = (u: string | null) => (u ?? '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '').toLowerCase();
  const hit = all.filter((r) => r.name.toLowerCase() === n.name.toLowerCase() || (n.ein && r.ein === n.ein) || url(r.website) === url(n.website));
  if (hit.length) fail(`${n.name} already matches ${JSON.stringify(hit)}`);
  // Government and school sites host many programs, so a shared domain is printed for review, not a stop.
  for (const d of all.filter((r) => domain(r.website) === domain(n.website))) console.log(`NOTE ${n.name}: same domain as #${d.id} ${d.name} (${d.isActive ? 'active' : 'archived'})`);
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

// #313 Rebuilding Together Sacramento: add Shelter & Housing and tags (Melissa: "approved - add categories and tags as needed").
const EDIT_ID = 313;
const EDIT_TAGS = ['homeowners']; // #313 already has home repair, low income homeowners, aging in place
const [r313] = await db.select().from(resources).where(eq(resources.id, EDIT_ID));
if (!r313 || !r313.isActive || !/Rebuilding Together/.test(r313.name)) fail(`#${EDIT_ID} is not the expected active listing`);
const [housing] = await db.select().from(categories).where(eq(categories.slug, 'shelter-and-housing'));
const has313 = (await db.select().from(resourceCategories).where(and(eq(resourceCategories.resourceId, EDIT_ID), eq(resourceCategories.categoryId, housing.id)))).length > 0;
const have313 = await db.select({ name: tags.name, position: resourceTags.position }).from(resourceTags).innerJoin(tags, eq(tags.id, resourceTags.tagId)).where(eq(resourceTags.resourceId, EDIT_ID));
const add313 = EDIT_TAGS.filter((t) => !have313.some((h) => h.name === t));
console.log(`\n#${EDIT_ID} ${r313.name}: tags now ${have313.map((h) => h.name).join('; ')}`);
console.log(`  category: ${has313 ? 'already in Shelter & Housing' : 'ADD Shelter & Housing'}; tags: ADD ${add313.join('; ') || '(none)'}`);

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
    if (!has313) await tx.insert(resourceCategories).values({ resourceId: EDIT_ID, categoryId: housing.id });
    let pos = have313.reduce((m, h) => Math.max(m, h.position ?? 0), -1) + 1;
    for (const name of add313) {
      let [tag] = await tx.select().from(tags).where(eq(tags.name, name));
      if (!tag) [tag] = await tx.insert(tags).values({ name }).returning();
      await tx.insert(resourceTags).values({ resourceId: EDIT_ID, tagId: tag.id, position: pos++ });
    }
    await tx.update(resources).set({ updatedBy: ACTOR, updatedAt: now }).where(eq(resources.id, EDIT_ID));
    console.log(`updated #${EDIT_ID}`);
  });
  console.log('\nDone.');
  client.close();
}
