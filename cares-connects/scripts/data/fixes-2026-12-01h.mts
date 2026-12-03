/**
 * One-off data fix (2026-12-01): results of checking the "Active, details to confirm" listings
 * against Melissa's active-presence rule (a 2026 copyright, or a post, listing or outside mention
 * in the last three months), done at her request the same day. Each listing below met the rule;
 * details come from each organization's own website on Dec 1. Sources are in the findings doc.
 * Listings that did not meet the rule stay Needs Verification and are not touched here.
 *   npm run data -- scripts/data/fixes-2026-12-01h.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-01h.mts --apply    # make the changes
 */
import { and, eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const now = new Date();

type Patch = Partial<Pick<typeof resources.$inferInsert, 'phone' | 'address' | 'website' | 'services' | 'notes'>>;

/** Listing name -> field changes. Every listing here is also marked Verified as of today. */
const CHANGES: Record<string, Patch> = {
  'Green Technical Education and Employment (Green Tech)': {
    phone: '(916) 224-1024',
    address: '1026 Florin Rd #152, Sacramento, CA 95831',
    notes:
      'Training sites include the Green Tech Urban Farm, 4309 38th St., and the Del Paso Heights Mobility Hub, 3741 May St., Sacramento. Classes are limited; call (916) 224-1024 or email admin@greentechedu.org to apply.',
  },
  'La Familia Counseling Center (Youth Programs, Maple Neighborhood Center)': {
    phone: '(916) 210-8773',
    address: '3301 37th Ave, Sacramento, CA 95824',
    services:
      "Free programs at La Familia's Maple Neighborhood Center: Youth Voice leadership program for ages 14 to 21 (civic engagement, violence and tobacco prevention); free Youth Pop-Up events for ages 12 to 21; mental health counseling for children and youth ages 0 to 21 with Medi-Cal; community health navigation (Medi-Cal enrollment, appointments, health workshops); support groups for all ages and for adults 55 and older. Partner programs on site include the Sacramento Adventure Playground (free after-school play for ages 6 to 15, run by Fairytale Town) and 916 Ink creative writing workshops. English and Spanish.",
    notes: 'After-hours emergency line: (916) 227-2600. Main office: 5523 34th Street, Sacramento, (916) 452-3601.',
  },
  'La Familia Counseling Center, Inc.': {
    notes:
      "Maple Neighborhood Center: 3301 37th Ave, Sacramento, (916) 210-8773. Children's mental health services are for ages 0 to 21 with Medi-Cal.",
  },
  'Powerhouse Ministries (Folsom)': {
    services:
      "No-cost residential recovery: the Women and Children's Center and the Men's Residential Recovery Center (relapse prevention, licensed therapy, case management, life skills, job readiness, family reunification). The Help Center, 11 Natoma Street, Folsom: walk-in help for people leaving homelessness, addiction, abuse, sex trafficking or incarceration, including homeless prevention, free medical clinic, treatment referrals, job readiness, housing connections, showers and case management. Help Center hours: Sunday 3 to 5 PM, Monday to Wednesday 9 AM to 4 PM, Thursday 9 AM to noon; closed Friday and Saturday.",
    notes: 'Serves eastern Sacramento County (Folsom and Rancho Cordova area). The Help Center was formerly called the Crisis and Community Care Center.',
  },
  "Placer Sheriff's Activities League, Inc. (PSAL)": {
    phone: '(530) 863-6996',
    website: 'https://www.placersal.com/programs',
    services:
      'Free programs for Placer County youth: after-school Brazilian jiujitsu club at E.V. Cain (Mondays and Tuesdays) and Auburn Elementary (Wednesdays and Thursdays) in Auburn; outdoor adventures (hiking, paddling, camping) for ages 13 and up with all equipment provided; summer field trips for ages 8 to 17 with entrance fees covered; mentorship for ages 13 to 17 with the National Police Activities League; school campus outreach. Register on the website.',
    notes: "Run in partnership with the Placer County Sheriff's Office. Email psal7725@gmail.com.",
  },
  'SHELTER, Inc. (Sacramento County Program)': {
    phone: '(925) 335-0698',
    notes: "Headquartered in Concord; the listed number is the agency's main line.",
  },
  'Sacramento County Department of Homeless Services and Housing (DHSH)': {
    notes:
      'For shelter, call 211. Department office hours are Monday to Friday 8 AM to 4:30 PM; questions by email to DHSHQuestions@saccounty.gov.',
  },
  'Sacramento LGBT Community Center (Mental Health Services)': {
    services:
      "Free individual counseling by appointment for ages 13 to 25, with a sliding scale for ages 25 and older; counseling Monday to Friday 10 AM to 6 PM. Adult drop-in respite for LGBTQ2+ people and allies 25 and older, held at partner sites during the Center's renovation: Tuesdays 9:30 AM to 12:30 PM and Thursdays 2 to 4 PM at St. John's, 1701 L St; Wednesdays 9 to 11 AM at Westminster, 1300 N St; Thursdays 11 AM to 1 PM at Exodus Project Outreach, 2324 L St; Fridays 9:30 AM to 12:30 PM at Trinity, 2620 Capitol Ave. Also community resource navigation, support groups and crisis support.",
    notes: 'Ages 24 and under can visit the Q-Spot youth center, 2031 K St, Sacramento.',
  },
  'Sacramento Metropolitan Air Quality Management District (Clean Cars 4 All)': {
    notes:
      'The program stopped accepting new applications on November 13, 2026 because of high demand. Check the website or call (855) 201-5626 to ask whether applications have reopened. Sacramento County residents only; Placer residents are not eligible.',
  },
  'Volunteers of America Northern California and Northern Nevada (Recovery Services, Options for Recovery)': {},
  'City of Sacramento Department of Community Response (DCR)': {},
  'FieldHaven Feline Center': {},
};

function fail(msg: string): never {
  console.error(`STOPPED, nothing changed: ${msg}`);
  client.close();
  process.exit(1);
}

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
const names = Object.keys(CHANGES);
const rows = await db.select().from(resources).where(and(eq(resources.isActive, true), inArray(resources.name, names)));
for (const n of names) {
  const found = rows.filter((r) => r.name === n);
  if (found.length !== 1) fail(`expected one active listing named "${n}", found ${found.length}`);
}
console.log('BEFORE (for restoring by hand if ever needed):');
console.log(JSON.stringify(rows.map(({ id, name, phone, address, website, services, notes, verificationStatus, verifiedAt }) => ({ id, name, phone, address, website, services, notes, verificationStatus, verifiedAt }))));
console.log('');
for (const n of names) {
  const r = rows.find((x) => x.name === n)!;
  const fields = Object.keys(CHANGES[n]);
  console.log(`VERIFY #${r.id} "${n}"${fields.length ? `; update ${fields.join(', ')}` : ''}`);
}

if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}

await db.transaction(async (tx) => {
  for (const n of names) {
    const r = rows.find((x) => x.name === n)!;
    await tx
      .update(resources)
      .set({ ...CHANGES[n], verificationStatus: 'verified', verifiedAt: now, updatedBy: 'data-fix: fixes-2026-12-01h', updatedAt: now })
      .where(eq(resources.id, r.id));
  }
});
console.log('\nDone.');
client.close();
