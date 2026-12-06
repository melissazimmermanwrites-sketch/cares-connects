/**
 * One-off data fix (2026-12-06), Melissa's request: the CalFresh post's food links pointed at food
 * searches; they now go to the county food pages (/ca-sacramento-county/food, /ca-placer-county/food).
 * The closing line that covered both counties is split into one link per county.
 *   npm run data -- scripts/data/fixes-2026-12-06.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-06.mts --apply    # make the change
 */
import { and, eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts, categories, resourceCategories, resources, resourceTags, tags } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: fixes-2026-12-06';
const BHS_SAC = 'https://dhs.saccounty.gov/us/en/behavioral-health/behavioral-health-services/entry-point/bhs-sac.html';
const OLD_BHS = 'https://dhs.saccounty.gov/BHS/Pages/Mental-Health-Services.aspx';
type Field = 'name' | 'website' | 'phone' | 'services' | 'notes' | 'verificationStatus';
type Change =
  | { field: Field; set: string | null; from: string | ((v: string) => boolean) }
  | { field: Field; replace: string; with: string }
  | { field: 'internalNotes'; append: string }
  | { field: Field; append2: string };
type Edit = { id: number; name: RegExp; changes: Change[]; addCategory?: string; addTags?: string[] };

const EDITS: Edit[] = [];

const SLUG = 'how-to-apply-for-calfresh-sacramento-placer';
const POST_EDITS: { slug: string; replace: string; with: string }[] = [
  { slug: SLUG, replace: '[Sacramento County](/category/food?county=sacramento)', with: '[Sacramento County](/ca-sacramento-county/food)' },
  { slug: SLUG, replace: '[Placer County](/category/food?county=placer)', with: '[Placer County](/ca-placer-county/food)' },
  {
    slug: SLUG,
    replace: '[Find food pantries and food banks in Sacramento and Placer counties.](/category/food)',
    with: 'Find food pantries and food banks in [Sacramento County](/ca-sacramento-county/food) and [Placer County](/ca-placer-county/food).',
  },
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
