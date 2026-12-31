/**
 * Small edits (2026-12-30), Content and SEO run, under Melissa's standing small-edit permission (Dec 4):
 *  - #375 Sacramento Superior Court self-help: the listing describes the family law center but gave the
 *    civil center's phone. The court phone directory (Effective April 27, 2026) gives 916-875-3400 for
 *    family law (Ridgeway courthouse) and 916-874-1421 for Civil Self-Help Services at 500 G Street.
 *  - SEO11 striking-distance rewrites, so the text answers the search (what, who, how, hours, phone):
 *    #221 Meals on Wheels Sacramento County, #346 Sacramento County IHSS Public Authority,
 *    #501 YoloCares, #231 Money Management International. Facts are the listings' own, checked against
 *    each organization's site or profile Dec 30, 2026.
 *   npm run data -- scripts/data/fixes-2026-12-30.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-30.mts --apply    # make the change
 */
import { and, eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts, categories, resourceCategories, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: fixes-2026-12-30';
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
    id: 375,
    name: /^Sacramento Superior Court \(Self-Help Center and Family Law Facilitator\)$/,
    changes: [
      { field: 'phone', from: '(916) 874-1421', set: '(916) 875-3400' },
      {
        field: 'services',
        from: starts('Free help for self-represented litigants: divorce'),
        set: "Free help for people handling a family law case without a lawyer: divorce and legal separation, parentage, child custody and visitation forms, child and spousal support (Family Law Facilitator), and domestic violence restraining orders. Go to the William R. Ridgeway Family Relations Courthouse, 3341 Power Inn Road, Sacramento, Monday to Friday, 8:30 AM to noon, and Monday to Thursday, 1:30 to 4 PM, or call (916) 875-3400. For name changes, civil harassment restraining orders, and other civil cases, go to Civil Self-Help Services at the downtown courthouse, 500 G Street, Room 250, Monday to Friday, 8:30 AM to 4 PM, (916) 874-1421. Staff explain the process and help with forms; they can't give legal advice or represent you.",
      },
    ],
  },
  {
    id: 221,
    name: /^Meals on Wheels Sacramento County/,
    changes: [
      {
        field: 'services',
        from: starts('Senior nutrition provider (formerly Meals on Wheels by ACC)'),
        set: "Meals on Wheels Sacramento County brings meals to homebound adults 60 and older anywhere in Sacramento County, and each delivery includes a wellness check. If you can get out, Community Cafes serve lunch with other older adults, and a restaurant program offers another way to get a meal. AniMEALS brings pet food along with your meals. To sign up yourself or a parent, call (916) 444-9533, Monday to Friday, 8 AM to 3:30 PM, or apply at mowsac.org; home delivery starts with a short intake assessment. There's no charge, and donations are welcome.",
      },
    ],
  },
  {
    id: 346,
    name: /^Sacramento County In-Home Supportive Services Public Authority/,
    changes: [
      {
        field: 'services',
        from: starts('Services include provider enrollment'),
        set: "The Sacramento County IHSS Public Authority enrolls caregivers who work for In-Home Supportive Services (IHSS) recipients and runs a free registry of screened caregivers. If you want to be paid to care for someone on IHSS, you enroll here: register online, attend an orientation, complete the forms, and pass a Department of Justice background check. If you receive IHSS and need a caregiver, call (916) 874-2888 for a list of registry caregivers matched to your needs, schedule, and location, or email IHSS-PA-RECIPIENT-REGISTRY@saccounty.gov. Caregivers who want to join the registry call the same number and choose option 2. The Public Authority also offers classes for caregivers and recipients. The public counter at 9300 Tech Center Drive, Suite 100, Sacramento, is open 8:30 AM to 4 PM, with forms drop-off 8 AM to 5 PM, Monday to Friday. To apply for IHSS care itself, call Sacramento County IHSS at (916) 874-9471.",
      },
    ],
  },
  {
    id: 501,
    name: /^YoloCares/,
    changes: [
      {
        field: 'services',
        from: starts('Nonprofit founded as Yolo Hospice'),
        set: "YoloCares is a nonprofit hospice and palliative care provider, founded as Yolo Hospice, that serves Sacramento, Placer, Yolo, Colusa, Sutter, and Solano counties. Families, patients, and doctors can start a hospice referral 24/7 at (800) 491-7711; Medicare, Medi-Cal, and private insurance cover care. The Center for Loss & Hope offers grief counseling and support groups open to anyone in the community, including YoloCares for Kids for children and teens. YoloCares also runs Galileo Place, an adult day program, and Joshua's House, a hospice home in Sacramento for people without housing. For other questions, call the office at (530) 758-5566.",
      },
    ],
  },
  {
    id: 231,
    name: /^Money Management International/,
    changes: [
      {
        field: 'services',
        from: starts('Free confidential credit counseling by phone and online 24/7'),
        set: "Money Management International (MMI), a nonprofit member of the National Foundation for Credit Counseling, gives free, confidential credit counseling to anyone, by phone at (866) 889-9347 or online, 24/7. In a session of about 45 minutes, a counselor goes over your budget and debts and helps you make a plan. Have your pay stubs, bank and creditor statements, and bills handy if you can. If it fits, MMI can set up a debt management plan that combines your payments, for a set-up fee and a monthly fee; you decide whether to join. MMI also offers housing, bankruptcy, and student loan counseling. It took over for the region's Consumer Credit Counseling Service (CCCS of the Sacramento Valley).",
      },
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
