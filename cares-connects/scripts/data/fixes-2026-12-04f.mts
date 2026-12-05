/**
 * One-off data fix (2026-12-04 night): small corrections under Melissa's standing permission for
 * small live edits that keep a page's topic and intent and support a stated goal (Dec 4, 22:34).
 * Wrong or out-of-date information people can see now:
 *   - DB3 #73 CalFresh: Call button dialed Placer only; use the statewide CalFresh line and list both
 *     county intake numbers in the notes (the old note pointed to a "Food tab" listing that no longer
 *     exists).
 *   - D15 (DB2 review sheet rows): dead websites swapped for each org's current page (#69, #102,
 *     #434, #171, #337); #524's dead domain cleared and the listing set to needs verification;
 *     #434 renamed (Strategies for Change is now WellSpace Health South); #331 renamed and reworded,
 *     because the county says the BHS-SAC line is not a crisis line, and added to Mental Health.
 *   - Blog: the suicide prevention post's dead county link; the warming centers post links
 *     "help with heating bills" to the SMUD and PG&E post (D13).
 * Each change checks the current value first and is skipped (reported) if it differs.
 *   npm run data -- scripts/data/fixes-2026-12-04f.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-04f.mts --apply    # make the changes
 */
import { and, eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts, categories, resourceCategories, resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: fixes-2026-12-04f';
const BHS_SAC = 'https://dhs.saccounty.gov/us/en/behavioral-health/behavioral-health-services/entry-point/bhs-sac.html';
const OLD_BHS = 'https://dhs.saccounty.gov/BHS/Pages/Mental-Health-Services.aspx';
type Field = 'name' | 'website' | 'phone' | 'services' | 'notes' | 'verificationStatus';
type Change =
  | { field: Field; set: string | null; from: string | ((v: string) => boolean) }
  | { field: Field; replace: string; with: string }
  | { field: 'internalNotes'; append: string };
type Edit = { id: number; name: RegExp; changes: Change[]; addCategory?: string };

const EDITS: Edit[] = [
  {
    id: 73,
    name: /^CalFresh/,
    changes: [
      { field: 'phone', from: '(888) 385-5160', set: '(877) 847-3663' },
      {
        field: 'notes',
        from: (v) => v.startsWith('Placer intake: (888) 385-5160; Sacramento intake: (800) 560-0976.'),
        set: 'Placer County: (888) 385-5160. Sacramento County: (800) 560-0976. The statewide CalFresh line, (877) 847-3663, can refer you to your county office.',
      },
    ],
  },
  {
    id: 69,
    name: /^Bishop Gallegos Maternity Home$/,
    changes: [
      { field: 'website', from: 'https://www.bgmh.org/', set: 'https://bgmhsacramento.org/' },
      { field: 'internalNotes', append: 'Dec 4 2026: old domain bgmh.org is gone; site moved to bgmhsacramento.org (Spring 2026 flyer seen). Phone (916) 395-9370 is not on the new site: confirm by call.' },
    ],
  },
  {
    id: 102,
    name: /^Chapa-De Indian Health \(Behavioral Health/,
    changes: [{ field: 'website', from: 'https://chapa-de.org/medical-care/substance-use-disorders-help/', set: 'https://chapa-de.org/addiction-substance-use/' }],
  },
  {
    id: 434,
    name: /^Strategies for Change/,
    changes: [
      { field: 'website', from: 'https://www.wellspacehealth.org/location/outpatient-south-strategies-for-change', set: 'https://www.wellspacehealth.org/services-and-programs/behavioral-health-co-occurring-continuum-of-care/' },
      { field: 'name', from: 'Strategies for Change (now part of WellSpace Health)', set: 'WellSpace Health South (Outpatient Substance Use Treatment)' },
      { field: 'internalNotes', append: 'Dec 4 2026: renamed from "Strategies for Change (now part of WellSpace Health)"; WellSpace retired the name and its location page. County SUD list still shows WellSpace Health South, 4343 Williamsbourgh Dr, (916) 395-3552.' },
    ],
  },
  {
    id: 171,
    name: /^Homeless Resource Council of the Sierras/,
    changes: [{ field: 'website', from: 'https://www.placer.ca.gov/508/Helpline-for-homeless-housing-resources', set: 'https://www.placer.ca.gov/4087/Homelessness' }],
  },
  {
    id: 524,
    name: /^Celebration Family Worship Center/,
    changes: [
      { field: 'website', from: 'https://www.celebrationfamilyworshipcenter.com/', set: null },
      { field: 'services', replace: 'Check the website for dates.', with: 'Call to confirm dates before you go.' },
      { field: 'verificationStatus', from: 'verified', set: 'needs_verification' },
      { field: 'internalNotes', append: 'Dec 4 2026: website domain gone; nothing from the church in the last three months. Call (530) 923-1849 to confirm the schedule; archive under the active-presence rule if no answer.' },
    ],
  },
  {
    id: 331,
    name: /^Sacramento County Behavioral Health Services \(24\/7 Mental Health Access and Crisis Line\)$/,
    addCategory: 'mental-health',
    changes: [
      { field: 'name', from: 'Sacramento County Behavioral Health Services (24/7 Mental Health Access and Crisis Line)', set: 'Sacramento County Behavioral Health Services Screening and Coordination (BHS-SAC)' },
      { field: 'website', from: OLD_BHS, set: BHS_SAC },
      {
        field: 'services',
        from: (v) => v.startsWith('Toll-free line answered 24 hours a day, 365 days a year for mental health crisis calls'),
        set: "Phone line answered 24 hours a day, 365 days a year for screening and referral into Sacramento County mental health and substance use treatment (Behavioral Health Services Screening and Coordination is the county's main entry point). Toll free (888) 881-4881; local line (916) 875-1055. Serves all ages; Medi-Cal and uninsured residents prioritized for county services. Interpreter services available. Online Behavioral Health Request Form on the website for non-urgent requests. This line is not for a crisis or emergency: for a mental health crisis, call or text 988, and for immediate danger, call 911.",
      },
      {
        field: 'notes',
        from: '7001-A East Parkway, Sacramento. County also funds mobile crisis support teams dispatched through 988 and this line. For immediate danger call 911.',
        set: "7001-A East Parkway, Sacramento. The county's mobile crisis team responds to 988 calls.",
      },
      { field: 'internalNotes', append: 'Dec 4 2026: renamed and reworded; the county BHS-SAC page says the line is not for crisis or emergencies and sends people in crisis to 988 or 911. Same phone numbers as #338 (likely duplicate, for Melissa to decide).' },
    ],
  },
  {
    id: 337,
    name: /^Sacramento County Department of Health Services \(Behavioral Health Services, Suicide Prevention/,
    changes: [{ field: 'website', from: OLD_BHS, set: BHS_SAC }],
  },
];

const POST_EDITS = [
  { slug: 'suicide-prevention-resources-sacramento-placer-counties', replace: OLD_BHS, with: BHS_SAC },
  { slug: 'warming-centers-sacramento-placer', replace: 'help with heating bills', with: '[help with heating bills](/blog/help-paying-smud-pge-bills)' },
];

const count = (s: string, sub: string) => s.split(sub).length - 1;
console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
let skipped = 0;

for (const e of EDITS) {
  const [row] = await db.select().from(resources).where(eq(resources.id, e.id));
  if (!row || !row.isActive || !e.name.test(row.name)) {
    console.log(`SKIP #${e.id}: not the expected active listing (${row?.name ?? 'missing'})`);
    skipped++;
    continue;
  }
  const set: Record<string, unknown> = {};
  for (const c of e.changes) {
    const cur = (row[c.field] as string | null) ?? '';
    if ('append' in c) {
      if (!cur.includes(c.append)) set[c.field] = cur ? `${cur}\n${c.append}` : c.append;
    } else if ('replace' in c) {
      if (count(cur, c.replace) === 1) set[c.field] = cur.replace(c.replace, c.with);
      else (console.log(`  SKIP #${e.id} ${c.field}: "${c.replace}" found ${count(cur, c.replace)} times`), skipped++);
    } else {
      const ok = typeof c.from === 'function' ? c.from(cur) : cur === c.from;
      if (ok) set[c.field] = c.set;
      else (console.log(`  SKIP #${e.id} ${c.field}: current value differs: ${JSON.stringify(cur)}`), skipped++);
    }
  }
  console.log(`#${e.id} ${row.name}`);
  for (const [k, v] of Object.entries(set)) console.log(`  ${k}:\n    BEFORE ${JSON.stringify(row[k as keyof typeof row])}\n    AFTER  ${JSON.stringify(v)}`);
  let catId: number | undefined;
  if (e.addCategory) {
    const [cat] = await db.select().from(categories).where(eq(categories.slug, e.addCategory));
    const has = cat && (await db.select().from(resourceCategories).where(and(eq(resourceCategories.resourceId, e.id), eq(resourceCategories.categoryId, cat.id)))).length > 0;
    if (!cat) (console.log(`  SKIP category ${e.addCategory}: not found`), skipped++);
    else if (!has) (catId = cat.id, console.log(`  category: ADD ${cat.name}`));
  }
  if (apply && (Object.keys(set).length || catId)) {
    if (Object.keys(set).length) await db.update(resources).set({ ...set, updatedBy: BY, updatedAt: new Date() }).where(eq(resources.id, e.id));
    if (catId) await db.insert(resourceCategories).values({ resourceId: e.id, categoryId: catId });
  }
}

for (const p of POST_EDITS) {
  const [post] = await db.select().from(blogPosts).where(eq(blogPosts.slug, p.slug));
  const n = post ? count(post.body, p.replace) : 0;
  if (!post || n !== 1) {
    console.log(`SKIP post ${p.slug}: "${p.replace}" found ${n} times`);
    skipped++;
    continue;
  }
  const i = post.body.indexOf(p.replace);
  console.log(`post ${p.slug}:\n  BEFORE ...${post.body.slice(Math.max(0, i - 60), i + p.replace.length + 20)}...\n  AFTER  ...${post.body.slice(Math.max(0, i - 60), i)}${p.with}${post.body.slice(i + p.replace.length, i + p.replace.length + 20)}...`);
  if (apply) await db.update(blogPosts).set({ body: post.body.replace(p.replace, p.with), updatedBy: BY }).where(eq(blogPosts.id, post.id));
}

console.log(`\n${skipped} skipped. ${apply ? 'Done.' : 'Dry run only. Re-run with --apply.'}`);
client.close();
