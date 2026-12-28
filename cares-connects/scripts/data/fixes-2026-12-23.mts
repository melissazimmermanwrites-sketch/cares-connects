/**
 * Small edits (2026-12-23), Content and SEO run, under Melissa's standing small-edit permission (Dec 4):
 *  - SEO11 striking-distance rewrites: services text for #31 AARP Tax-Aide, #64 BenefitsCal,
 *    #125 Covered California and #52 AMI Housing now answer the search (what it is, who it's for,
 *    how to apply, hours, phone). Facts are the listings' own facts, reordered; nothing new added.
 *  - DB11: #202 LSNC phone (916) 551-2140 -> (916) 551-2150 (LSNC's site, the Superior Court
 *    referral page, the County fair housing page and the City TPP resources page all give 2150 for
 *    the Sacramento office; the court lists 2140 as the Senior Legal Hotline). Same fix in the rent post.
 *  - #537 Rancho Cordova HART: old intake address replaced with last winter's check-in site from
 *    ranchocordovahart.org/shelter (2722 Dawes Street, Suite B).
 * Written in a run without repo access, so it has not been dry run yet.
 *   npm run data -- scripts/data/fixes-2026-12-23.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-23.mts --apply    # make the change
 */
import { and, eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts, categories, resourceCategories, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: fixes-2026-12-23';
type Field = 'name' | 'website' | 'phone' | 'address' | 'services' | 'notes' | 'verificationStatus';
type Change =
  | { field: Field; set: string | null; from: string | ((v: string) => boolean) }
  | { field: Field; replace: string; with: string }
  | { field: 'internalNotes'; append: string }
  | { field: Field; append2: string };
type Edit = { id: number; name: RegExp; changes: Change[]; addCategory?: string; addTags?: string[] };

const starts = (p: string) => (v: string) => v.startsWith(p);

const EDITS: Edit[] = [
  {
    id: 31,
    name: /AARP Foundation Tax-Aide/,
    changes: [
      {
        field: 'services',
        from: starts('Free tax preparation by IRS-certified volunteers'),
        set: "Free tax preparation from IRS-certified volunteers, open early February to mid-April at sites across Placer and Sacramento counties. You don't need to be an AARP member and there is no age limit, though the focus is taxpayers 50 and older with low to moderate income. Choose one-visit preparation in person, drop-off, a fully remote option where you upload your documents, or coached self-preparation. Find a site with the Tax-Aide Site Locator on the AARP website or call (888) 227-7669. Appointments are recommended.",
      },
    ],
  },
  {
    id: 64,
    name: /^BenefitsCal/,
    changes: [
      {
        field: 'services',
        from: starts('Statewide online portal to apply for and manage CalWORKs'),
        set: "BenefitsCal is the State of California's free website to apply for CalFresh food benefits, Medi-Cal health coverage, CalWORKs cash aid and county General Assistance, open 24/7 in multiple languages. Your application goes to your county (Placer County Human Services or Sacramento County DHA), which then interviews you by phone or in person. After you apply, use BenefitsCal to upload documents, report changes, read notices, check your status and renew. For help applying, call Placer County at (888) 385-5160 or Sacramento County DHA at (800) 560-0976.",
      },
    ],
  },
  {
    id: 125,
    name: /^Covered California$/,
    changes: [
      {
        field: 'services',
        from: starts('Subsidized private health insurance for California residents'),
        set: "Covered California is the state's health insurance marketplace, where you can compare health plans and get help paying for them. It's for California residents without affordable coverage through a job, with income-based financial help for households above Medi-Cal limits; the same application checks whether you qualify for Medi-Cal. Open enrollment usually runs November through January, and you can enroll any time after a qualifying life event. Apply at coveredca.com, call (800) 300-1506 (Monday to Friday, 8 AM to 6 PM, longer hours during open enrollment), or get free in-person help from a Certified Enrollment Counselor, including at Community HealthWorks, SNAHC and Peach Tree.",
      },
    ],
  },
  {
    id: 52,
    name: /^AMI Housing/,
    changes: [
      {
        field: 'services',
        from: starts('Broadest supportive housing portfolio in Placer'),
        set: "AMI Housing is a nonprofit that houses more than 400 people a night in Placer and Nevada counties who might otherwise be homeless. Programs include permanent supportive housing (Sun Rose Apartments in Roseville, 82 units where tenants pay 30% of income, plus 62 more beds with no time limit), transitional housing in shared homes in Roseville, Rocklin and Auburn for up to 2 years, peer supported housing, housing for youth about 16 to 25 with Turning Point, Monarch House (a 5-bed, 2-week emergency respite home), a 15-bed adult residential facility, rapid rehousing for CalWORKs families and others, and City of Roseville homeless prevention with short-term rent, utility and deposit help. Referrals come through the Housing Coordination Team. Call the Auburn office at (530) 878-5088, Monday to Friday, 9 AM to 4 PM (closed noon to 1).",
      },
    ],
  },
  {
    id: 202,
    name: /^Legal Services of Northern California \(Housing/,
    changes: [{ field: 'phone', from: '(916) 551-2140', set: '(916) 551-2150' }],
  },
  {
    id: 537,
    name: /^Rancho Cordova HART/,
    changes: [
      {
        field: 'services',
        replace: ', with an intake site at 10009 Folsom Blvd, Suite 100.',
        with: '. Last winter (January 11 to February 21, 2026), guests checked in at 2722 Dawes Street, Suite B, starting at 5 PM, and rode to a host church for the night.',
      },
      { field: 'address', from: '10009 Folsom Blvd, Suite 100, Sacramento, CA 95827', set: null },
    ],
  },
];

const POST_EDITS: { slug: string; replace: string; with: string }[] = [
  { slug: 'rent-help-sacramento-county', replace: '(/resource/202), (916) 551-2140', with: '(/resource/202), (916) 551-2150' },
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
    if ('append2' in c) {
      if (!cur.includes(c.append2)) set[c.field] = cur ? `${cur.trimEnd()} ${c.append2}` : c.append2;
    } else if ('append' in c) {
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
  const newTags: string[] = [];
  if (e.addTags?.length) {
    const have = await db.select({ name: tags.name }).from(resourceTags).innerJoin(tags, eq(tags.id, resourceTags.tagId)).where(eq(resourceTags.resourceId, e.id));
    for (const t of e.addTags) if (!have.some((h) => h.name === t)) newTags.push(t);
    if (newTags.length) console.log(`  tags: ADD ${newTags.join('; ')}`);
  }
  if (apply && newTags.length) {
    const pos = await db.select({ p: resourceTags.position }).from(resourceTags).where(eq(resourceTags.resourceId, e.id));
    let next = pos.reduce((m, r) => Math.max(m, r.p), -1) + 1;
    for (const t of newTags) {
      await db.insert(tags).values({ name: t }).onConflictDoNothing();
      const [tag] = await db.select().from(tags).where(eq(tags.name, t));
      await db.insert(resourceTags).values({ resourceId: e.id, tagId: tag!.id, position: next++ });
    }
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
