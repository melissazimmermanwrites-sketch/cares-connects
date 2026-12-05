/**
 * One-off data fix (2026-12-05), Melissa's Dec 5 decisions plus small edits under her standing
 * small-edit permission:
 *   - D8: Sacramento Food Bank & Family Services (#356) leads with food, then CalFresh help, then
 *     diapers; website goes to the home page instead of /diapers.
 *   - D6: Greater Sacramento Urban League: Job Center #164 tagged for job placement and training;
 *     Entrepreneurship #163 tagged "small business support"; new tag "economic education" on
 *     listings that teach money skills (financial literacy, credit and money coaching, homebuyer
 *     education, life-skills money management). Tax prep alone is not included.
 *   - D17: one-sentence additions carried over from merged duplicates (#412, #254, #100) and #55's
 *     life coach line (its supportive-services page confirms only that).
 *   - #434 notes: staff remarks moved to Internal notes (it was skipped by the notes rewrite).
 *   npm run data -- scripts/data/fixes-2026-12-05a.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-05a.mts --apply    # make the changes
 */
import { and, eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts, categories, resourceCategories, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: fixes-2026-12-05a';
const BHS_SAC = 'https://dhs.saccounty.gov/us/en/behavioral-health/behavioral-health-services/entry-point/bhs-sac.html';
const OLD_BHS = 'https://dhs.saccounty.gov/BHS/Pages/Mental-Health-Services.aspx';
type Field = 'name' | 'website' | 'phone' | 'services' | 'notes' | 'verificationStatus';
type Change =
  | { field: Field; set: string | null; from: string | ((v: string) => boolean) }
  | { field: Field; replace: string; with: string }
  | { field: 'internalNotes'; append: string }
  | { field: Field; append2: string };
type Edit = { id: number; name: RegExp; changes: Change[]; addCategory?: string; addTags?: string[] };

const ECON = 'economic education';
const EDITS: Edit[] = [
  {
    id: 356,
    name: /^Sacramento Food Bank & Family Services$/,
    changes: [
      { field: 'website', from: 'https://www.sacramentofoodbank.org/diapers', set: 'https://www.sacramentofoodbank.org/' },
      {
        field: 'services',
        from: (v) => v.startsWith('Official diaper bank for Sacramento County'),
        set: 'Free food for children, adults and seniors through neighborhood food distributions at more than 200 sites across Sacramento County, plus food for seniors 60 and older. Help applying for CalFresh. Also the official diaper bank for Sacramento County (National Diaper Bank Network member): free diapers through 52 partner agencies countywide; check the diaper distribution list on the website or call a partner agency first to confirm sizes in stock.',
      },
    ],
  },
  { id: 164, name: /^Greater Sacramento Urban League \(Sacramento Works Job Center\)/, changes: [], addTags: ['job placement', 'job training', 'employment assistance'] },
  { id: 163, name: /^Greater Sacramento Urban League \(Entrepreneurship/, changes: [], addTags: ['small business support', ECON] },
  ...([1, 27, 44, 148, 165, 193, 214, 231, 233, 250, 258, 260, 288, 336, 383, 384, 469] as const).map((id) => ({ id, name: /./, changes: [], addTags: [ECON] })),
  {
    id: 412,
    name: /^Society of St\. Vincent de Paul, Sacramento Diocesan Council$/,
    changes: [{ field: 'services', append2: 'Rent help usually requires an eviction or 3-day notice, and utility help requires a shut-off notice; each kind of help is generally one time only.' }],
  },
  {
    id: 55,
    name: /^Anti-Recidivism Coalition/,
    changes: [{ field: 'services', append2: 'New members attend an orientation and are assigned a life coach.' }],
  },
  {
    id: 254,
    name: /^Northern California Construction Training/,
    changes: [{ field: 'services', append2: 'People on probation or parole can also be referred through Sacramento County Probation or parole partners, or apply through their probation officer or case manager.' }],
  },
  {
    id: 100,
    name: /^Chapa-De Indian Health \(Auburn Health Center\)$/,
    changes: [{ field: 'services', append2: 'Verified American Indian and Alaska Native patients receive care at no cost through Indian Health Service funding.' }],
  },
  {
    id: 434,
    name: /^WellSpace Health South/,
    changes: [
      {
        field: 'notes',
        from: (v) => v.startsWith('Sites: 4343 Williamsbourgh Dr') && v.includes('Cross-reference: WellSpace Health row'),
        set: 'Sites: 4343 Williamsbourgh Dr, Sacramento 95823 (South Behavioral Health Center) and 4441 Auburn Blvd, Sacramento 95841. Formerly Strategies for Change, now part of WellSpace Health.',
      },
      { field: 'internalNotes', append: 'Dec 5 2026: moved from public notes: NPI records list the sites as WellSpace Health Strategies for Change South and North; strategies4change.org is no longer a reliable source. Address and phone confirmed on wellspacehealth.org July 2026. Same 501(c)(3) as the WellSpace Health listing.' },
    ],
  },
];

const POST_EDITS: { slug: string; replace: string; with: string }[] = [];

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
