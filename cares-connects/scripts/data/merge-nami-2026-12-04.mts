/**
 * One-off data fix (2026-12-04), approved by Melissa: each NAMI affiliate had three copies of its
 * listing, one per category tab in the old sheet.
 *   - NAMI Placer County: keep #239, archive #240 and #241 (merged_into 239)
 *   - NAMI Sacramento:    keep #242, archive #243 and #244 (merged_into 242)
 * Archived listings' old addresses 301 to the kept one. Kept listings get the archived ones'
 * categories, counties and tags, EXCEPT Medical and Dental Health, which is removed from the kept
 * listings too (NAMI offers peer support and education, not medical care).
 * Text fixes, checked against the affiliates' sites on 2026-12-04:
 *   - #239: NAMI Placer County does not currently offer NAMI Connection (namipc.org), so that
 *     clause comes out of its services.
 *   - #242: NAMI Sacramento's Connection groups now meet in person and online.
 * Nothing is deleted. Stops without changing anything if a listing or text is not as expected.
 *   npm run data -- scripts/data/merge-nami-2026-12-04.mts            # dry run
 *   npm run data -- scripts/data/merge-nami-2026-12-04.mts --apply    # make the change
 */
import { and, eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import {
  categories,
  resourceCategories,
  resourceCounties,
  resources,
  resourceTags,
  tags,
} from '../../src/server/db/schema';
import { resourceParam } from '../../src/shared/slug';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: merge-nami-2026-12-04';
const today = new Date();
const DROP_CATEGORY = 'Medical and Dental Health';

const GROUPS = [
  {
    keep: 239,
    archive: [240, 241],
    name: 'NAMI Placer County',
    edit: { from: 'NAMI Connection peer support groups for adults living with mental illness; ', to: '' },
  },
  {
    keep: 242,
    archive: [243, 244],
    name: 'NAMI Sacramento',
    edit: {
      from: 'NAMI Connection Recovery Support Groups for adults living with mental illness (online)',
      to: 'NAMI Connection Recovery Support Groups for adults living with mental illness (in person and online)',
    },
  },
];
const FILL = ['phone', 'website', 'address', 'mission', 'services', 'notes', 'ein'] as const;

const ids = GROUPS.flatMap((g) => [g.keep, ...g.archive]);
const rows = await db.select().from(resources).where(inArray(resources.id, ids));
const byId = new Map(rows.map((r) => [r.id, r]));
const catRows = await db
  .select({ resourceId: resourceCategories.resourceId, id: categories.id, name: categories.name })
  .from(resourceCategories)
  .innerJoin(categories, eq(categories.id, resourceCategories.categoryId))
  .where(inArray(resourceCategories.resourceId, ids));
const countyRows = await db.select().from(resourceCounties).where(inArray(resourceCounties.resourceId, ids));
const tagRows = await db
  .select({ resourceId: resourceTags.resourceId, id: tags.id, name: tags.name, position: resourceTags.position })
  .from(resourceTags)
  .innerJoin(tags, eq(tags.id, resourceTags.tagId))
  .where(inArray(resourceTags.resourceId, ids));

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
console.log('BEFORE (for restoring by hand if ever needed):');
console.log(JSON.stringify({ resources: rows, catRows, countyRows, tagRows }));
console.log('');

const problems: string[] = [];
const plans = GROUPS.map((g) => {
  const keep = byId.get(g.keep);
  const archived = g.archive.map((id) => byId.get(id));
  for (const r of [keep, ...archived]) {
    if (!r) problems.push(`${g.name}: a listing is missing`);
    else if (r.name !== g.name) problems.push(`#${r.id} is "${r.name}", expected "${g.name}"`);
    else if (!r.isActive) problems.push(`#${r.id} is already archived`);
  }
  if (keep && !String(keep.services ?? '').includes(g.edit.from)) problems.push(`#${g.keep}: services text not as expected`);
  const keepCats = new Set(catRows.filter((c) => c.resourceId === g.keep).map((c) => c.id));
  const addCats = [
    ...new Map(
      catRows
        .filter((c) => g.archive.includes(c.resourceId) && !keepCats.has(c.id) && c.name !== DROP_CATEGORY)
        .map((c) => [c.id, c]),
    ).values(),
  ];
  const dropCats = catRows.filter((c) => c.resourceId === g.keep && c.name === DROP_CATEGORY);
  const keepCounties = new Set(countyRows.filter((c) => c.resourceId === g.keep).map((c) => c.countyId));
  const addCounties = [
    ...new Set(countyRows.filter((c) => g.archive.includes(c.resourceId) && !keepCounties.has(c.countyId)).map((c) => c.countyId)),
  ];
  const keepTags = new Set(tagRows.filter((t) => t.resourceId === g.keep).map((t) => t.id));
  const addTags = [
    ...new Map(
      tagRows
        .filter((t) => g.archive.includes(t.resourceId) && !keepTags.has(t.id))
        .sort((a, b) => a.resourceId - b.resourceId || a.position - b.position)
        .map((t) => [t.id, t]),
    ).values(),
  ];
  const fill: Partial<Record<(typeof FILL)[number], string>> = {};
  if (keep) {
    for (const f of FILL) {
      if (keep[f]) continue;
      const donor = archived.find((r) => r && r[f]);
      if (donor) fill[f] = String(donor[f]);
    }
  }
  const services = keep ? String(fill.services ?? keep.services ?? '').replace(g.edit.from, g.edit.to) : '';
  return { g, keep, addCats, dropCats, addCounties, addTags, fill, services };
});

for (const p of plans) {
  if (!p.keep) continue;
  console.log(`MERGE ${p.g.name}`);
  console.log(`  KEEP    #${p.keep.id}  /resource/${resourceParam(p.keep)}`);
  for (const id of p.g.archive) console.log(`  ARCHIVE #${id}  /resource/${id}-${resourceParam(p.keep).split('-').slice(1).join('-')}  ->  /resource/${resourceParam(p.keep)}`);
  console.log(`  - category: ${p.dropCats.map((c) => c.name).join('; ') || 'none'}`);
  console.log(`  + categories: ${p.addCats.map((c) => c.name).join('; ') || 'none'}`);
  console.log(`  + counties: ${p.addCounties.length}; + tags: ${p.addTags.map((t) => t.name).join('; ') || 'none'}`);
  for (const [f, v] of Object.entries(p.fill)) console.log(`  + ${f} (blank on kept): ${v}`);
  console.log(`  services before: ${p.keep.services}`);
  console.log(`  services after:  ${p.services}\n`);
}

if (problems.length) {
  console.log(`STOPPED, nothing changed:\n  ${problems.join('\n  ')}`);
} else if (!apply) {
  console.log('Dry run only. Re-run with --apply to make these changes.');
} else {
  await db.transaction(async (tx) => {
    for (const p of plans) {
      const k = p.g.keep;
      if (p.dropCats.length)
        await tx
          .delete(resourceCategories)
          .where(and(eq(resourceCategories.resourceId, k), inArray(resourceCategories.categoryId, p.dropCats.map((c) => c.id))));
      if (p.addCats.length)
        await tx.insert(resourceCategories).values(p.addCats.map((c) => ({ resourceId: k, categoryId: c.id }))).onConflictDoNothing();
      if (p.addCounties.length)
        await tx.insert(resourceCounties).values(p.addCounties.map((countyId) => ({ resourceId: k, countyId }))).onConflictDoNothing();
      if (p.addTags.length) {
        const start = tagRows.filter((t) => t.resourceId === k).reduce((m, t) => Math.max(m, t.position + 1), 0);
        await tx
          .insert(resourceTags)
          .values(p.addTags.map((t, n) => ({ resourceId: k, tagId: t.id, position: start + n })))
          .onConflictDoNothing();
      }
      await tx
        .update(resources)
        .set({ isActive: false, mergedInto: k, duplicateGroup: null, ...(p.fill.ein ? { ein: null } : {}), updatedBy: ACTOR, updatedAt: today })
        .where(inArray(resources.id, p.g.archive));
      const note = `Merged duplicates ${p.g.archive.map((i) => `#${i}`).join(', ')} into this listing and removed ${DROP_CATEGORY} on ${today.toISOString().slice(0, 10)} (${ACTOR}).`;
      await tx
        .update(resources)
        .set({
          ...p.fill,
          services: p.services,
          duplicateGroup: null,
          internalNotes: [p.keep!.internalNotes, note].filter(Boolean).join('\n'),
          updatedBy: ACTOR,
          updatedAt: today,
        })
        .where(eq(resources.id, k));
    }
  });
  console.log('Done: 4 NAMI listings archived and redirected; 2 kept listings updated.');
}
client.close();
