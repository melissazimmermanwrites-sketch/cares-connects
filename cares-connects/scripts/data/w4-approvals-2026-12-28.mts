/**
 * W4 approvals (2026-12-28): adds 4 listings Melissa marked "Verified - publish" on the review sheet
 * "CARES weekly additions review 2026-12-28": Loomis Senior LIFE Center, City of Sacramento Triple-R
 * Adult Day Centers, City of Rocklin seniors, Alzheimer's Aid Society of Northern California.
 * Copy of weekly-aging-2026-12-28.mts. Edits to existing listings are in w4-edits-2026-12-28.mts.
 *   npm run data -- scripts/data/w4-approvals-2026-12-28.mts            # dry run
 *   npm run data -- scripts/data/w4-approvals-2026-12-28.mts --apply    # make the changes
 */
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, counties, discoveries, resourceCategories, resourceCounties, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: w4-approvals-2026-12-28.mts';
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
    "name": "Loomis Senior LIFE Center",
    "ein": "901177784",
    "website": "https://loomisseniorlifecenter.com/",
    "phone": "(916) 251-9584",
    "address": "6414 Brace Road, Loomis, CA 95650",
    "mission": "A nonprofit senior center in Loomis, started in 1978, offering a twice-weekly day of activities, breakfast and lunch for adults 55 and over.",
    "services": "Activities for men and women 55 and over on Tuesdays and Thursdays, 8 AM to 1 PM, in the Sakura Room at Issei Hall (First United Methodist Church of Loomis). Activities start at 9 AM and include sewing, art and crafts, Cardio Gold and Silver Stretchercize exercise, chair yoga, table games, health and finance talks and entertainment, with a continental breakfast and lunch at noon. The daily fee is $5 and covers breakfast, lunch and all activities. Call (916) 251-9584 or email loomisseniorlife@gmail.com.",
    "notes": "A membership form is on the center's website.",
    "internalNotes": "Added Dec 28, 2026 on Melissa's yes (review sheet W4, 'Verified - publish'; she verified it herself). Sources: https://loomisseniorlifecenter.com/ (same site as fuchsia-mouse-gz6g.squarespace.com), /classes, /lunch-program, /events-2-1 (Tue and Thu 8am to 1pm, activities from 9am, lunch 12:00 or 12:15 (pages differ), 55+, $5 daily fee, 6414 Brace Road, Issei Hall Sakura Room, (916) 251-9584, loomisseniorlife@gmail.com). Loomis Chamber listing (Director Jennifer Knisley). Started 1978 by Soroptimist International of Rocklin/Loomis. EIN 90-1177784 (IRS discovery). Weekly run evidence: newest dated item May 2, 2026, so it failed the automatic active-presence test; Melissa confirmed.",
    "counties": [
      "placer"
    ],
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true,
    "categories": [
      "aging-adult",
      "food"
    ],
    "tags": [
      "seniors",
      "older adults",
      "senior center",
      "senior lunch",
      "exercise classes",
      "social activities",
      "loomis",
      "placer county"
    ]
  },
  {
    "name": "City of Sacramento (Triple-R Adult Day Centers)",
    "ein": null,
    "website": "https://www.cityofsacramento.gov/ypce/Older_Adult_Services/Triple-R_Adult_Day_Centers",
    "phone": "(916) 808-1448",
    "address": null,
    "mission": "City of Sacramento adult day programs for people living with memory loss, dementia or Alzheimer's, with support for the family members who care for them.",
    "services": "Weekday adult day programs for adults with mild to severe memory loss, dementia or Alzheimer's: activities, exercise, music, cooking and gardening, a hot lunch and snacks, help with mobility and toileting, and behavior support. Caregivers can join workshops, support groups and paint nights. Three locations, Monday to Friday: Midtown at the Hart Senior Center (915 27th Street, 8 AM to 5 PM, (916) 808-8375); Club Refresh at Woodlake School for early-stage memory loss (700 Southgate Road, 9 AM to 2 PM, (916) 808-6475); and South Land Park at the South Hills Center (5962 South Land Park Drive, 8 AM to 5 PM, (916) 808-4003). The monthly fee depends on care needs and how many days a week someone attends (2 to 5); long-term care insurance is often accepted. To start, call a site to schedule a visit; a new-member interview sets up a plan of care. The program director's line is (916) 808-1448.",
    "notes": "Rides are not provided. The program points families to Paratransit and ACC Rides for transportation.",
    "internalNotes": "Added Dec 28, 2026 on Melissa's yes (review sheet W4, 'Verified - publish'; she verified it herself). Source: https://www.cityofsacramento.gov/ypce/Older_Adult_Services/Triple-R_Adult_Day_Centers (three sites, hours and phones as listed; Program Director Chantell Guerrero (916) 808-1448 or 808-6106; monthly fee by care needs and attendance; long-term care insurance often accepted; no transportation, refers to Paratransit 429-2009 and ACC Rides 393-9026 x333; visit then new-member interview and Plan of Care). Page footer Copyright 2023, no date; failed the automatic active-presence test; Melissa confirmed. Government (City of Sacramento YPCE). Same domain as other cityofsacramento.gov listings.",
    "counties": [
      "sacramento"
    ],
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true,
    "categories": [
      "aging-adult",
      "in-home-help"
    ],
    "tags": [
      "seniors",
      "older adults",
      "adult day care",
      "dementia",
      "alzheimers",
      "memory loss",
      "caregivers",
      "respite care",
      "government",
      "sacramento county"
    ]
  },
  {
    "name": "City of Rocklin (Seniors and Active Adults)",
    "ein": null,
    "website": "https://www.rocklin.ca.gov/745/Seniors",
    "phone": "(916) 625-5200",
    "address": "5460 5th Street, Rocklin, CA 95677",
    "mission": "City of Rocklin Parks and Recreation classes and social programs for older adults.",
    "services": "City recreation programs for older adults. Free: Game Night and Bridge (50 and over), Stitch and Social (55 and over), and Financial Foundation. Classes with a fee: Senior Stretch and Fitness, Zumba Gold, Sit and Be Fit and line dance. AARP Driver Safety classes (50 and over) are offered from time to time. Call Rocklin Parks and Recreation at (916) 625-5200 or check the current recreation guide for days and times.",
    "notes": "The city does not list senior meals or trips; for lunch programs in Placer County, call Seniors First at (530) 889-9500.",
    "internalNotes": "Added Dec 28, 2026 on Melissa's yes (review sheet W4, 'Verified - publish'; she verified it herself). Source: https://www.rocklin.ca.gov/745/Seniors (programs, ages, free vs fee; 5460 5th Street, 916-625-5200; no copyright year). Old rocklin.ca.us URLs 302 to the home page. https://www.rocklin.ca.gov/491/Recreation-Guide lists Spring/Summer 2026 as a previous guide; the current guide (indd.adobe.com) would not open. Indirect activity evidence; Melissa confirmed. Government (City of Rocklin).",
    "counties": [
      "placer"
    ],
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true,
    "categories": [
      "aging-adult"
    ],
    "tags": [
      "seniors",
      "older adults",
      "active adults",
      "exercise classes",
      "social activities",
      "driver safety",
      "government",
      "rocklin",
      "placer county"
    ]
  },
  {
    "name": "Alzheimer's Aid Society of Northern California",
    "ein": "942721961",
    "website": "http://www.alzaid.org/",
    "phone": "(916) 483-2002",
    "address": "2641 Cottage Way, Suite 4, Sacramento, CA 95825",
    "mission": "A Sacramento nonprofit that supports people living with Alzheimer's disease and other dementias and the families who care for them.",
    "services": "Support for families caring for someone with Alzheimer's disease or another dementia, and for people living with memory loss: caregiver support groups, peer support, information packets, a free monthly consultation with an attorney, and a newsletter. Call (916) 483-2002 for meeting times and to ask for information.",
    "notes": "Call ahead to confirm support group days and times.",
    "internalNotes": "Added Dec 28, 2026 on Melissa's yes (review sheet W4, 'Verified - publish'; she verified it herself). Third-party sources only (our checker could not load alzaid.org): Benevity cause page (EIN 94-2721961; services: caregiver support groups, support for people with memory loss, peer support, info packets, monthly free attorney consultation, newsletter, public speaking); localwiki.org/sac/Alzheimers_Aid_Society (2641 Cottage Way Ste 4; website www.alzaid.org); Comstock's Cap Cares; 916-483-2002. ProPublica: 501(c)(3), FY2025 990-EZ filed May 11, 2026. Website and phone not checked on the org's own site by this run; Melissa verified.",
    "counties": [
      "sacramento"
    ],
    "statewide": false,
    "status": "verified",
    "sharedDomainOk": true,
    "categories": [
      "aging-adult"
    ],
    "tags": [
      "seniors",
      "older adults",
      "alzheimers",
      "dementia",
      "memory loss",
      "caregivers",
      "support groups",
      "sacramento county"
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
