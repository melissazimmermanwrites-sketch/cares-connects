/**
 * Small edit (2026-12-27), under Melissa's standing small-edit permission (Dec 4), finishing DB11:
 * the rent post gives the LSNC phone twice, and fixes-2026-12-23.mts corrected only the first.
 * This corrects the "Call for free legal help" line: (916) 551-2140 -> (916) 551-2150.
 * #204 LSNC (Sacramento County Office) phone and staff contact phone, and the #202 staff contact
 * phone, get the same correction (lsnc.net, the Superior Court legal referral page and the City
 * tenant resources page give 2150 for the Sacramento office, checked Dec 27).
 * It also prints (read-only) any active listing or other post that still has 551-2140. Those are
 * not changed: 2140 is the Senior Legal Hotline, so it can be right elsewhere.
 *   npm run data -- scripts/data/fixes-2026-12-27.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-27.mts --apply    # make the change
 */
import { eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { blogPosts, resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: fixes-2026-12-27';
const SLUG = 'rent-help-sacramento-county';
const OLD = '551-2140';
const NEW = '551-2150';
const LINE = /(\[Legal Services of Northern California\]\(\/resource\/202\), \*\*\(916\) )551-2140(\*\*)/g;

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);

const [post] = await db.select().from(blogPosts).where(eq(blogPosts.slug, SLUG));
const hits = post ? [...post.body.matchAll(LINE)] : [];
if (!post || hits.length !== 1) {
  console.log(`SKIP post ${SLUG}: line found ${hits.length} times`);
} else {
  const i = hits[0].index;
  const after = post.body.replace(LINE, `$1${NEW}$2`);
  console.log(`post ${SLUG}:\n  BEFORE ...${post.body.slice(Math.max(0, i - 40), i + 130)}...\n  AFTER  ...${after.slice(Math.max(0, i - 40), i + 130)}...`);
  if (apply) await db.update(blogPosts).set({ body: after, updatedBy: BY }).where(eq(blogPosts.id, post.id));
}

const LISTINGS: { id: number; name: RegExp; fields: ('phone' | 'contactPhone')[] }[] = [
  { id: 202, name: /^Legal Services of Northern California \(Housing/, fields: ['contactPhone'] },
  { id: 204, name: /^Legal Services of Northern California \(Sacramento County Office/, fields: ['phone', 'contactPhone'] },
];
for (const l of LISTINGS) {
  const [row] = await db.select().from(resources).where(eq(resources.id, l.id));
  if (!row || !row.isActive || !l.name.test(row.name)) {
    console.log(`SKIP #${l.id}: not the expected active listing (${row?.name ?? 'missing'})`);
    continue;
  }
  const set: Record<string, string> = {};
  for (const f of l.fields) {
    if ((row[f] ?? '').startsWith(`(916) ${OLD}`)) set[f] = row[f]!.replace(OLD, NEW);
    else console.log(`  SKIP #${l.id} ${f}: current value differs: ${JSON.stringify(row[f])}`);
  }
  console.log(`#${l.id} ${row.name}`);
  for (const [f, v] of Object.entries(set)) console.log(`  ${f}: BEFORE ${row[f as 'phone' | 'contactPhone']}  AFTER ${v}`);
  if (apply && Object.keys(set).length) await db.update(resources).set({ ...set, updatedBy: BY, updatedAt: new Date() }).where(eq(resources.id, l.id));
}

console.log(`\nStill showing ${OLD} (not changed here):`);
for (const r of await db.select().from(resources).where(eq(resources.isActive, true))) {
  for (const f of ['phone', 'services', 'notes', 'mission', 'contactPhone'] as const) {
    if (String(r[f] ?? '').includes(OLD)) console.log(`  #${r.id} ${r.name} [${f}]`);
  }
}
for (const p of await db.select().from(blogPosts)) {
  const n = p.body.split(OLD).length - 1;
  if (n) console.log(`  post ${p.slug}: ${n} time(s)`);
}
console.log(`\n${apply ? 'Done.' : 'Dry run only. Re-run with --apply.'}`);
client.close();
