/**
 * Weekly listings expansion (2026-12-21), Medical and Dental Health. Adds 6 PRE-APPROVED listings
 * (Melissa, Dec 5: government program, own site shows the category, active within three months).
 * Every other candidate went to the review sheet "CARES weekly additions review 2026-12-21".
 * Copy of w2-approvals-2026-12-18.mts without the #313 edit. Data is JSON so apostrophes are safe.
 * Stops on a name, EIN or exact website match; a shared website domain is printed as a NOTE.
 *   npm run data -- scripts/data/weekly-medical-2026-12-21.mts            # dry run
 *   npm run data -- scripts/data/weekly-medical-2026-12-21.mts --apply    # make the changes
 */
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, counties, discoveries, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: weekly-medical-2026-12-21.mts';
const now = new Date();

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
    "name": "California Department of Health Care Services (Every Woman Counts)",
    "ein": null,
    "website": "https://www.dhcs.ca.gov/ewc-program/",
    "phone": null,
    "address": null,
    "mission": "A free state program that pays for breast and cervical cancer screening for California residents with low income and no or limited health insurance.",
    "services": "Free breast and cervical cancer screening, follow-up diagnostic tests, and referrals for treatment. Who qualifies: cervical cancer screening from age 21; breast cancer screening from age 40 for people at average risk, or younger for people at high risk; breast diagnostic services at any age for anyone with breast symptoms. You also need a California address, an income within the program limits, and no or limited health insurance, and you cannot already be getting these services through Medi-Cal or another government program. Enrollment lasts one year and can be renewed. To get started, use the Find Provider link on the Every Woman Counts website to find a clinic near you.",
    "notes": "The program website does not list a phone number for the public, so start with the provider search or ask your clinic whether it takes Every Woman Counts.",
    "internalNotes": "Source: https://www.dhcs.ca.gov/ewc-program/ (eligibility: ages, income criteria, no or limited insurance, not covered by Medi-Cal or another government program, California address, one-year enrollment; article:modified_time 2026-10-08; Copyright 2026) and https://www.dhcs.ca.gov/services/every-woman-counts/ (free screening, diagnostics and treatment referrals for eligible uninsured and underinsured low-income residents; Find Provider link apps.dhcs.ca.gov/PCPSearch/; modified 2026-10-09; Copyright 2026; provider TA session Oct 8, 2026). Registration: California DHCS (.ca.gov). Active presence: page modified Oct 9, 2026. No consumer phone on either page, so none listed; the income table PDF was not read, so no dollar figures are given. Same domain as other DHCS listings (#224, #225, #75). Checked Dec 21, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "placer",
      "sacramento"
    ],
    "statewide": true,
    "status": "verified",
    "sharedDomainOk": true,
    "categories": [
      "medical-and-dental-health"
    ],
    "tags": [
      "cancer screening",
      "mammogram",
      "breast cancer",
      "cervical cancer",
      "free",
      "uninsured",
      "low income",
      "women",
      "government",
      "statewide"
    ]
  },
  {
    "name": "California Department of Health Care Services (Family PACT)",
    "ein": null,
    "website": "https://www.dhcs.ca.gov/services/office-of-family-planning-officeoffamilyplanning/",
    "phone": "(916) 650-0414",
    "address": null,
    "mission": "A state program that pays for family planning and reproductive health care at no cost for Californians with low income who have no other coverage for it.",
    "services": "Family planning and reproductive health services at no cost for eligible Californians with low income who have no other health coverage for family planning. Care comes from clinics and providers enrolled in Family PACT, so you go to a participating provider rather than a state office. Provider and client resources are on familypact.org. For questions, call the DHCS Office of Family Planning at (916) 650-0414 or email Family.Pact@dhcs.ca.gov.",
    "notes": "Family PACT stands for Family Planning, Access, Care, and Treatment. The phone number is the state program office, not a clinic.",
    "internalNotes": "Source: https://www.dhcs.ca.gov/services/office-of-family-planning-officeoffamilyplanning/ (Family PACT, no-cost family planning and reproductive health services to eligible low-income Californians with no other source of coverage for family planning; enrolled provider network; phone (916) 650-0414; Family.Pact@dhcs.ca.gov; P.O. Box 997413, MS 8400, Sacramento 95899; familypact.org link; article:modified_time 2026-06-26; Copyright 2026; stored copy Oct 27, 2026). familypact.org was not fetched. Registration: California DHCS (.ca.gov). Active presence: 2026 copyright and June 2026 update. Checked Dec 21, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "placer",
      "sacramento"
    ],
    "statewide": true,
    "status": "verified",
    "sharedDomainOk": true,
    "categories": [
      "medical-and-dental-health"
    ],
    "tags": [
      "family planning",
      "birth control",
      "reproductive health",
      "free",
      "low income",
      "uninsured",
      "government",
      "statewide"
    ]
  },
  {
    "name": "Medi-Cal Dental (DHCS Dental Benefit)",
    "ein": null,
    "website": "https://www.dhcs.ca.gov/services/medi-cal-dental/",
    "phone": "(800) 322-6384",
    "address": null,
    "mission": "The dental benefit for people enrolled in Medi-Cal, run by the California Department of Health Care Services.",
    "services": "Dental care for Medi-Cal members, including exams, x-rays and cleanings, emergency care for pain, fillings, extractions, root canals, crowns, deep cleanings (scaling and root planing) and ongoing gum care, full and partial dentures, and orthodontics for children who qualify. To find a dentist who takes Medi-Cal, call the Medi-Cal Dental Customer Service Line at (800) 322-6384 or search the Smile, California website (smilecalifornia.org). Check the Medi-Cal Dental website for the latest benefit changes.",
    "notes": "You need to be enrolled in Medi-Cal to use this benefit.",
    "internalNotes": "Source: https://www.dhcs.ca.gov/services/medi-cal-dental/ (covered services list, Customer Service Line (800) 322-6384, Smile, California link, hot topic \"[February 2026] Medi-Cal Dental Benefit Changes\" (not read, so no specific changes are claimed); article:modified_time 2026-05-20; Copyright 2026; stored copy Oct 13, 2026). Same number on the Sacramento County Oral Health dental resource list (Eng Resource 2025 final.pdf). smilecalifornia.org could not be fetched. Registration: California DHCS (.ca.gov). Active presence: 2026 copyright. Checked Dec 21, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "placer",
      "sacramento"
    ],
    "statewide": true,
    "status": "verified",
    "sharedDomainOk": true,
    "categories": [
      "medical-and-dental-health"
    ],
    "tags": [
      "dental",
      "dentist",
      "medi-cal",
      "teeth cleaning",
      "dentures",
      "root canal",
      "children",
      "adults",
      "government",
      "statewide"
    ]
  },
  {
    "name": "California Department of Health Care Services (Hearing Aid Coverage for Children Program, HACCP)",
    "ein": null,
    "website": "https://www.dhcs.ca.gov/services/hearing-aid-coverage-for-children-program/",
    "phone": "(833) 956-2878",
    "address": null,
    "mission": "A state program that covers hearing aids for eligible children and youth, ages 0 to 20.",
    "services": "Hearing aid coverage for eligible children and youth, ages 0 to 20. Children whose health plan covers hearing aids only up to $1,500 or less can get supplemental coverage. Apply online through the HACCP portal (haccp.dhcs.ca.gov) or the Apply for Coverage page on the program website, which also lists the eligibility rules. For questions, call (833) 956-2878 (multilingual and TTY), Monday to Friday, 8 AM to 5 PM, or email HACCP@maximus.com.",
    "notes": "Coverage is renewed each year with a renewal application.",
    "internalNotes": "Source: https://www.dhcs.ca.gov/services/hearing-aid-coverage-for-children-program/ (ages 0 to 20; supplemental coverage when other coverage limit is $1,500 or less; phone (833) 956-2878 multilingual TTY/TDD, Mon to Fri 8 AM to 5 PM; HACCP@maximus.com; portal haccp.dhcs.ca.gov; HACCP AER renewal application; 2026 Action Plan; article:modified_time 2026-06-22; Copyright 2026; stored copy Oct 16, 2026). Eligibility subpage (income and insurance rules) not read, so not stated. Registration: California DHCS (.ca.gov). Active presence: 2026 copyright and 2026 Action Plan. Checked Dec 21, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "placer",
      "sacramento"
    ],
    "statewide": true,
    "status": "verified",
    "sharedDomainOk": true,
    "categories": [
      "medical-and-dental-health",
      "disability-support"
    ],
    "tags": [
      "hearing aids",
      "hearing loss",
      "deaf and hard of hearing",
      "children",
      "youth",
      "kids",
      "government",
      "statewide"
    ]
  },
  {
    "name": "Sacramento County Department of Health Services (California Children's Services, CCS)",
    "ein": null,
    "website": "https://dhs.saccounty.gov/us/en/public-health/services/maternal-child-and-family-services/ccs/for-individuals-and-families.html",
    "phone": "(916) 875-9900",
    "address": null,
    "mission": "The Sacramento County office of California Children's Services, a state program for children and young adults with certain diseases or health problems.",
    "services": "California Children's Services (CCS) is a state program for children and young adults up to 21 years old who have certain diseases or health problems. Families in Sacramento County apply through the county CCS office. Call (916) 875-9900 to ask whether your child may qualify and how to apply. The state CCS website, linked from the county page, explains the medical, income and residency rules.",
    "notes": "CCS covers specific medical conditions, so ask the office whether your child's condition is one of them.",
    "internalNotes": "Source: Sacramento County CCS page for individuals and families (dhs.saccounty.gov; children and young adults up to 21 with certain diseases or health problems; phone (916) 875-9900; links to DHCS CCS; no date on page). Active presence: the DHCS County Offices for CCS page (dhcs.ca.gov, article:modified_time 2026-10-07, Copyright 2026) lists the Sacramento County CCS office with the same phone, fax (916) 854-9500, and an address read from the Punjabi-language version as 9616 Micron Avenue, Suite 970, Sacramento 95827 (not used until confirmed in English). Registration: Sacramento County (.gov). Same domain as other dhs.saccounty.gov listings. Checked Dec 21, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "sacramento"
    ],
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true,
    "categories": [
      "medical-and-dental-health",
      "disability-support"
    ],
    "tags": [
      "children",
      "young adults",
      "special health care needs",
      "chronic illness",
      "disability",
      "government",
      "sacramento county"
    ]
  },
  {
    "name": "Placer County Health and Human Services (California Children's Services, CCS)",
    "ein": null,
    "website": "https://www.placer.ca.gov/2884/California-Childrens-Services",
    "phone": "(530) 886-3630",
    "address": "11434 B Avenue, Suite 610, Auburn, CA 95603",
    "mission": "The Placer County office of California Children's Services, a state program for children and young adults with certain medical conditions.",
    "services": "California Children's Services (CCS) is a state program for children and young adults under 21 with certain medical conditions. To qualify for treatment services, the child must live in Placer County and the family must have an adjusted gross income under $40,000, unless the child already has Medi-Cal. Families above that limit can still qualify if the child's care is expected to cost more than 20% of family income. There is no income test for diagnostic services or the Medical Therapy Program. Services are by appointment, Monday to Friday, 8 AM to 5 PM. Call (530) 886-3630 to apply or ask questions; documents can be left in the drop box in the HHS Center lobby.",
    "notes": "CCS is not a health insurance program. Fax: (530) 886-3613.",
    "internalNotes": "Source: https://www.placer.ca.gov/2884/California-Childrens-Services (under 21; county residency; AGI under $40,000 unless on Medi-Cal; 20% of income exception; no financial test for diagnostic services or Medical Therapy Program; not a health insurance program; phone 530-886-3630, fax 530-886-3613; 11434 B Avenue, Ste 610, Auburn 95603; by appointment Mon to Fri 8 AM to 5 PM; drop box in HHS Center lobby; no date on page). Active presence: the DHCS County Offices for CCS page (dhcs.ca.gov, article:modified_time 2026-10-07, Copyright 2026) lists Placer CCS with the same phone and fax; it gives the address as 11484 B Ave (the county page says 11434; county page used). Registration: Placer County (.gov). Same domain as other placer.ca.gov listings. Checked Dec 21, 2026 by the weekly listings run. Pre-approved (Melissa, Dec 5): government program, own site shows the category, active presence shown above.",
    "counties": [
      "placer"
    ],
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true,
    "categories": [
      "medical-and-dental-health",
      "disability-support"
    ],
    "tags": [
      "children",
      "young adults",
      "special health care needs",
      "chronic illness",
      "disability",
      "medical therapy",
      "government",
      "auburn",
      "placer county"
    ]
  }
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
