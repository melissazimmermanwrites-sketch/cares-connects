/**
 * W4 edits (2026-12-28), Melissa's decisions on "CARES weekly additions review 2026-12-28":
 *   - Add the Aging Adult category to 7 senior listings: #205, #388, #389, #390, #428, #43, #35.
 *   - #27 3Strands: phone to the site footer line, (916) 365-2606.
 *   - #38 Acres of Hope: address to "Auburn, CA" only (location privacy for a residential program
 *     for homeless women and children). Any "Applegate" or "Lake Arthur" wording in its services or
 *     public notes is changed to "the Auburn area" for the same reason.
 * Each id is checked against an expected name. Before and after values are printed.
 *   npm run data -- scripts/data/w4-edits-2026-12-28.mts            # dry run
 *   npm run data -- scripts/data/w4-edits-2026-12-28.mts --apply    # make the changes
 */
import { and, eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { categories, resourceCategories, resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: w4-edits-2026-12-28.mts';
const now = new Date();
const P = 'Dec 28 2026 (Melissa, review sheet W4):';

const ADD_AGING: Record<number, RegExp> = {
  205: /Senior Legal Hotline/, 388: /Meals on Wheels Placer/, 389: /Placer Rides/, 390: /Telephone Reassurance/,
  428: /Stanford Settlement.*Senior Center/, 43: /Transportation Information/, 35: /ACC Rides/,
};
const FIELDS: Record<number, { expect: RegExp; set: Partial<Record<'phone' | 'address', string>>; why: string }> = {
  27: { expect: /3Strands/, set: { phone: '(916) 365-2606' }, why: 'phone set to the 3sgf.org footer main line.' },
  38: { expect: /Acres of Hope/, set: { address: 'Auburn, CA' }, why: 'street address removed for location privacy; the program publishes only PO Box 238, Auburn, CA 95604.' },
};

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
const [aging] = await db.select().from(categories).where(eq(categories.slug, 'aging-adult'));
if (!aging) throw new Error('aging-adult category missing');
const ids = [...Object.keys(ADD_AGING), ...Object.keys(FIELDS)].map(Number);
const rows = await db.select().from(resources).where(inArray(resources.id, ids));
let skipped = 0;

for (const [k, re] of Object.entries(ADD_AGING)) {
  const id = Number(k);
  const r = rows.find((x) => x.id === id);
  if (!r || !r.isActive || !re.test(r.name)) { console.log(`SKIP #${id}: ${r ? JSON.stringify(r.name) : 'missing'} (active ${r?.isActive})`); skipped++; continue; }
  const has = (await db.select().from(resourceCategories).where(and(eq(resourceCategories.resourceId, id), eq(resourceCategories.categoryId, aging.id)))).length > 0;
  if (has) { console.log(`#${id} ${r.name}: already in Aging Adult, nothing to do`); continue; }
  const note = `${P} added to Aging Adult (senior-only program).`;
  console.log(`#${id} ${r.name}: ADD category aging-adult`);
  if (apply) {
    await db.insert(resourceCategories).values({ resourceId: id, categoryId: aging.id });
    await db.update(resources).set({ internalNotes: r.internalNotes ? `${r.internalNotes}\n${note}` : note, updatedBy: BY, updatedAt: now }).where(eq(resources.id, id));
  }
}
for (const [k, f] of Object.entries(FIELDS)) {
  const id = Number(k);
  const r = rows.find((x) => x.id === id);
  if (!r || !r.isActive || !f.expect.test(r.name)) { console.log(`SKIP #${id}: ${r ? JSON.stringify(r.name) : 'missing'}`); skipped++; continue; }
  const before = Object.keys(f.set).map((key) => `${key} was ${JSON.stringify((r as Record<string, unknown>)[key] ?? null)}`).join('; ');
  const note = `${P} ${f.why} (${before})`;
  console.log(`#${id} ${r.name}:`);
  for (const [key, v] of Object.entries(f.set)) console.log(`  ${key} BEFORE ${JSON.stringify((r as Record<string, unknown>)[key] ?? null)} AFTER ${JSON.stringify(v)}`);
  const textFix: Record<string, string> = {};
  if (id === 38) {
    for (const key of ['services', 'notes', 'mission'] as const) {
      const v = r[key];
      if (v && /Applegate|Lake Arthur/i.test(v)) {
        const nv = key === 'notes'
          ? v.replace(/^Campus: 17855 Lake Arthur Rd\., Applegate, CA 95703; mail: P\.O\. Box 238, Auburn, CA 95604\./, 'Mail: P.O. Box 238, Auburn, CA 95604.')
          : v.replace(/on a rural campus in Applegate/gi, 'on a rural campus in the Auburn area').replace(/17855 Lake Arthur R(oa)?d\.?,?\s*/gi, '').replace(/\bin Applegate\b/gi, 'in the Auburn area').replace(/Applegate/gi, 'the Auburn area');
        textFix[key] = nv;
        console.log(`  ${key} BEFORE ${JSON.stringify(v)}`);
        console.log(`  ${key} AFTER  ${JSON.stringify(nv)}`);
      }
    }
  }
  if (apply) await db.update(resources).set({ ...f.set, ...textFix, internalNotes: r.internalNotes ? `${r.internalNotes}\n${note}` : note, updatedBy: BY, updatedAt: now }).where(eq(resources.id, id));
}
console.log(`\n${skipped} skipped. ${apply ? 'Done.' : 'Dry run only. Re-run with --apply.'}`);
client.close();
