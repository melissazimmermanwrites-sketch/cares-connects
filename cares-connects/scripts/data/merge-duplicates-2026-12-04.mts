/**
 * One-off data fix (2026-12-04), to-do DB1: merge true duplicate listings.
 *
 * For each pair below, keeps one listing and ARCHIVES the other with merged_into set, so the
 * archived listing's old address redirects (301) to the one kept. Nothing is deleted.
 * The kept listing gains anything only the archived one had: categories, counties, tags, and any
 * field left blank on the kept listing (phone, website, address, mission, services, notes, EIN).
 * Text that differs between the two is NOT combined: the kept listing's text stays, and the dry
 * run prints both versions so Melissa can see what the archived one said.
 *
 * Which one stays: verified over needs-verification, then more categories, then more filled
 * fields, then the lower id. KEEP overrides that choice for a pair.
 *
 * REVIEW groups (Saint John's, Hope Cooperative, SVdP Lincoln) are only printed side by side:
 * the dry run never plans a merge for them and --apply skips them.
 *
 * Every pair is matched by id AND a name check; a pair that fails the check, or where either
 * listing is already archived, is skipped and reported.
 *   npm run data -- scripts/data/merge-duplicates-2026-12-04.mts            # dry run
 *   npm run data -- scripts/data/merge-duplicates-2026-12-04.mts --apply    # make the change
 */
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resourceParam } from '../../src/shared/slug';
import {
  categories,
  counties,
  discoveries,
  resourceCategories,
  resourceCounties,
  resources,
  resourceTags,
  tags,
} from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const ACTOR = 'data-fix: merge-duplicates-2026-12-04';
const today = new Date();

const PAIRS: { ids: [number, number]; name: RegExp; label: string }[] = [
  { ids: [418, 419], name: /vincent/i, label: 'St. Vincent de Paul Roseville (a)' },
  { ids: [420, 421], name: /vincent/i, label: 'St. Vincent de Paul Roseville (b)' },
  { ids: [411, 412], name: /vincent/i, label: 'SVdP Diocesan Council' },
  { ids: [221, 222], name: /meals on wheels/i, label: 'Meals on Wheels Sacramento County' },
  { ids: [34, 36], name: /acc/i, label: 'ACC Senior Services' },
  { ids: [55, 56], name: /recidivism/i, label: 'Anti-Recidivism Coalition' },
  { ids: [100, 101], name: /chapa/i, label: 'Chapa-De' },
  { ids: [192, 193], name: /kids\s?first/i, label: 'KidsFirst' },
  { ids: [200, 201], name: /latino/i, label: 'Latino Leadership Council' },
  { ids: [206, 207], name: /lighthouse/i, label: 'Lighthouse' },
  { ids: [307, 308], name: /pro youth/i, label: 'PRO Youth and Families' },
  { ids: [313, 314], name: /rebuilding/i, label: 'Rebuilding Together Sacramento' },
  { ids: [469, 470], name: /waking/i, label: 'Waking the Village' },
  { ids: [297, 298], name: /pirs|independent resource/i, label: 'PIRS' },
  { ids: [38, 39], name: /acres/i, label: 'Acres of Hope' },
  { ids: [217, 218], name: /lutheran/i, label: 'Lutheran Social Services' },
  { ids: [59, 60], name: /assistance league/i, label: 'Assistance League of Greater Placer' },
  { ids: [254, 255], name: /construction/i, label: 'Northern California Construction Training' },
  // Case-by-case groups Melissa approved on 2026-12-04.
  { ids: [380, 381], name: /john/i, label: "Saint John's" },
  { ids: [173, 174], name: /hope/i, label: 'Hope Cooperative' },
  { ids: [416, 417], name: /vincent/i, label: 'SVdP Lincoln' },
];
// Printed for review only. NAMI Placer #240/#241 is held until NAMI Connection is confirmed;
// #382 and #468 turned up in Semrush's duplicate-title report and still need Melissa's yes.
const REVIEW: { ids: number[]; name: RegExp; label: string }[] = [
  { ids: [240, 241], name: /nami/i, label: 'NAMI Placer (held)' },
  { ids: [381, 382, 383, 385], name: /john/i, label: "Saint John's #382" },
  { ids: [468, 469], name: /waking/i, label: 'Waking the Village #468' },
];
/** Pair label -> id to keep, as Melissa approved on 2026-12-04. */
const KEEP: Record<string, number> = {
  KidsFirst: 193,
  'Assistance League of Greater Placer': 59,
  "Saint John's": 381,
  'Hope Cooperative': 173,
  'SVdP Lincoln': 416,
};
/** Public text added to a kept listing, approved with the merge. Appended once; skipped if already there. */
const APPEND_SERVICES: Record<number, string> = {
  416: 'Food pantry open Tuesday to Friday, 8am to noon.',
};

const FILL = ['phone', 'website', 'address', 'mission', 'services', 'notes', 'ein'] as const;
const COMPARE = ['name', 'phone', 'website', 'address', 'mission', 'services', 'notes'] as const;

const allIds = [...PAIRS.flatMap((p) => p.ids), ...REVIEW.flatMap((g) => g.ids)];
const rows = await db.select().from(resources).where(inArray(resources.id, allIds));
const byId = new Map(rows.map((r) => [r.id, r]));
const catRows = await db
  .select({ resourceId: resourceCategories.resourceId, id: categories.id, name: categories.name })
  .from(resourceCategories)
  .innerJoin(categories, eq(categories.id, resourceCategories.categoryId))
  .where(inArray(resourceCategories.resourceId, allIds));
const countyRows = await db
  .select({ resourceId: resourceCounties.resourceId, id: counties.id, name: counties.name })
  .from(resourceCounties)
  .innerJoin(counties, eq(counties.id, resourceCounties.countyId))
  .where(inArray(resourceCounties.resourceId, allIds));
const tagRows = await db
  .select({ resourceId: resourceTags.resourceId, id: tags.id, name: tags.name, position: resourceTags.position })
  .from(resourceTags)
  .innerJoin(tags, eq(tags.id, resourceTags.tagId))
  .where(inArray(resourceTags.resourceId, allIds));
const pointedAt = await db
  .select({ id: resources.id, name: resources.name, mergedInto: resources.mergedInto })
  .from(resources)
  .where(inArray(resources.mergedInto, allIds));

const catsOf = (id: number) => catRows.filter((c) => c.resourceId === id);
const countiesOf = (id: number) => countyRows.filter((c) => c.resourceId === id);
const tagsOf = (id: number) => tagRows.filter((t) => t.resourceId === id).sort((a, b) => a.position - b.position);
const norm = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
const filled = (r: (typeof rows)[number]) => FILL.filter((f) => norm(r[f])).length;
const path = (r: (typeof rows)[number]) => `/resource/${resourceParam(r)}`;

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
console.log('BEFORE (for restoring by hand if ever needed):');
console.log(JSON.stringify({ resources: rows, catRows, countyRows, tagRows, pointedAt }));
console.log('');

type Plan = {
  label: string;
  keep: (typeof rows)[number];
  archive: (typeof rows)[number];
  addCats: number[];
  addCounties: number[];
  addTags: { id: number; name: string }[];
  fill: Partial<Record<(typeof FILL)[number], string>>;
  differs: (typeof COMPARE)[number][];
  identicalPublicText: boolean;
};
const plans: Plan[] = [];
const report: unknown[] = [];

for (const p of PAIRS) {
  const [a, b] = p.ids.map((id) => byId.get(id));
  const problem = !a || !b
    ? `missing listing (${p.ids.filter((id) => !byId.has(id)).map((i) => `#${i}`).join(', ')})`
    : !p.name.test(a.name) || !p.name.test(b.name)
      ? `name check failed: #${a.id} "${a.name}" / #${b.id} "${b.name}"`
      : !a.isActive || !b.isActive
        ? `already archived: ${[a, b].filter((r) => !r.isActive).map((r) => `#${r.id} (merged_into ${r.mergedInto ?? 'none'})`).join(', ')}`
        : '';
  if (problem || !a || !b) {
    console.log(`SKIP ${p.label}: ${problem}\n`);
    report.push({ label: p.label, ids: p.ids, skip: problem });
    continue;
  }
  const rank = (r: typeof a) =>
    [r.verificationStatus === 'verified' ? 1 : 0, catsOf(r.id).length, filled(r), -r.id] as number[];
  const cmp = (x: number[], y: number[]) => x.findIndex((v, i) => v !== y[i]);
  const ra = rank(a);
  const rb = rank(b);
  const i = cmp(ra, rb);
  let keep = i === -1 || ra[i] > rb[i] ? a : b;
  if (KEEP[p.label]) {
    if (KEEP[p.label] !== a.id && KEEP[p.label] !== b.id) {
      console.log(`SKIP ${p.label}: KEEP #${KEEP[p.label]} is not in this pair\n`);
      report.push({ label: p.label, ids: p.ids, skip: 'KEEP id not in pair' });
      continue;
    }
    keep = KEEP[p.label] === a.id ? a : b;
  }
  const archive = keep === a ? b : a;
  const why = KEEP[p.label]
    ? 'chosen by Melissa'
    : ['verified', 'more categories', 'more filled fields', 'lower id'][i === -1 ? 3 : i];

  const keepCatIds = new Set(catsOf(keep.id).map((c) => c.id));
  const keepCountyIds = new Set(countiesOf(keep.id).map((c) => c.id));
  const keepTagIds = new Set(tagsOf(keep.id).map((t) => t.id));
  const plan: Plan = {
    label: p.label,
    keep,
    archive,
    addCats: catsOf(archive.id).filter((c) => !keepCatIds.has(c.id)).map((c) => c.id),
    addCounties: countiesOf(archive.id).filter((c) => !keepCountyIds.has(c.id)).map((c) => c.id),
    addTags: tagsOf(archive.id).filter((t) => !keepTagIds.has(t.id)).map((t) => ({ id: t.id, name: t.name })),
    fill: {},
    differs: [],
    identicalPublicText: true,
  };
  for (const f of FILL) if (!norm(keep[f]) && norm(archive[f])) plan.fill[f] = String(archive[f]);
  for (const f of COMPARE) {
    if (norm(keep[f]) && norm(archive[f]) && norm(keep[f]) !== norm(archive[f])) plan.differs.push(f);
    if (norm(keep[f]) !== norm(archive[f])) plan.identicalPublicText = false;
  }
  plans.push(plan);

  console.log(`MERGE ${p.label}  (${why})`);
  console.log(`  KEEP    #${keep.id} "${keep.name}"  ${keep.verificationStatus}  ${path(keep)}`);
  console.log(`  ARCHIVE #${archive.id} "${archive.name}"  ${archive.verificationStatus}  ${path(archive)}`);
  console.log(`  REDIRECT ${path(archive)}  ->  ${path(keep)}`);
  console.log(`  categories kept: ${catsOf(keep.id).map((c) => c.name).join('; ') || 'none'}`);
  if (plan.addCats.length) console.log(`  + categories: ${catsOf(archive.id).filter((c) => plan.addCats.includes(c.id)).map((c) => c.name).join('; ')}`);
  if (plan.addCounties.length) console.log(`  + counties: ${countiesOf(archive.id).filter((c) => plan.addCounties.includes(c.id)).map((c) => c.name).join('; ')}`);
  if (plan.addTags.length) console.log(`  + tags: ${plan.addTags.map((t) => t.name).join('; ')}`);
  for (const [f, v] of Object.entries(plan.fill)) console.log(`  + ${f} (blank on kept): ${v}`);
  for (const f of plan.differs) {
    console.log(`  DIFFERS ${f}:`);
    console.log(`    kept:     ${String(keep[f]).replace(/\s+/g, ' ')}`);
    console.log(`    archived: ${String(archive[f]).replace(/\s+/g, ' ')}`);
  }
  const extra = APPEND_SERVICES[keep.id];
  if (extra && !String(keep.services ?? '').includes(extra)) {
    plan.fill.services = [keep.services, extra].filter(Boolean).join(' ');
    console.log(`  SERVICES TEXT, approved addition:\n    before: ${keep.services}\n    after:  ${plan.fill.services}`);
  }
  console.log(`  public text identical: ${plan.identicalPublicText ? 'yes' : 'no'}\n`);
  report.push({
    label: p.label,
    why,
    keep: { id: keep.id, name: keep.name, path: path(keep), status: keep.verificationStatus, website: keep.website, phone: keep.phone },
    archive: { id: archive.id, name: archive.name, path: path(archive), status: archive.verificationStatus, website: archive.website, phone: archive.phone },
    addCategories: catsOf(archive.id).filter((c) => plan.addCats.includes(c.id)).map((c) => c.name),
    addCounties: countiesOf(archive.id).filter((c) => plan.addCounties.includes(c.id)).map((c) => c.name),
    addTags: plan.addTags.map((t) => t.name),
    fill: plan.fill,
    differs: Object.fromEntries(plan.differs.map((f) => [f, { kept: keep[f], archived: archive[f] }])),
    identicalPublicText: plan.identicalPublicText,
  });
}

console.log('REVIEW GROUPS (not merged by this script):');
for (const g of REVIEW) {
  console.log(`\n${g.label}`);
  const group = g.ids.map((id) => byId.get(id));
  for (const [n, r] of group.entries()) {
    if (!r) {
      console.log(`  #${g.ids[n]}: not found`);
      continue;
    }
    console.log(`  #${r.id} "${r.name}" ${r.isActive ? 'active' : 'ARCHIVED'} ${r.verificationStatus}${g.name.test(r.name) ? '' : '  (name check failed)'}`);
    console.log(`    phone ${r.phone ?? '-'} | web ${r.website ?? '-'} | address ${r.address ?? '-'}`);
    console.log(`    categories: ${catsOf(r.id).map((c) => c.name).join('; ')} | counties: ${countiesOf(r.id).map((c) => c.name).join('; ')}`);
    console.log(`    services: ${String(r.services ?? '').replace(/\s+/g, ' ')}`);
    console.log(`    notes: ${String(r.notes ?? '').replace(/\s+/g, ' ')}`);
  }
  report.push({
    label: g.label,
    review: group.filter(Boolean).map((r) => ({
      id: r!.id,
      name: r!.name,
      active: r!.isActive,
      status: r!.verificationStatus,
      phone: r!.phone,
      website: r!.website,
      address: r!.address,
      services: r!.services,
      notes: r!.notes,
      categories: catsOf(r!.id).map((c) => c.name),
      counties: countiesOf(r!.id).map((c) => c.name),
    })),
  });
}

console.log(`\nSUMMARY: ${plans.length} merges planned, ${PAIRS.length - plans.length} skipped, ${plans.filter((p) => p.identicalPublicText).length} with identical public text.`);
console.log(`REPORT_JSON ${JSON.stringify(report)}`);

if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
} else {
  await db.transaction(async (tx) => {
    for (const p of plans) {
      const k = p.keep.id;
      const x = p.archive.id;
      if (p.addCats.length)
        await tx.insert(resourceCategories).values(p.addCats.map((categoryId) => ({ resourceId: k, categoryId }))).onConflictDoNothing();
      if (p.addCounties.length)
        await tx.insert(resourceCounties).values(p.addCounties.map((countyId) => ({ resourceId: k, countyId }))).onConflictDoNothing();
      if (p.addTags.length) {
        const start = tagsOf(k).reduce((m, t) => Math.max(m, t.position + 1), 0);
        await tx
          .insert(resourceTags)
          .values(p.addTags.map((t, n) => ({ resourceId: k, tagId: t.id, position: start + n })))
          .onConflictDoNothing();
      }
      // An EIN is unique, so it has to leave the archived listing before the kept one takes it.
      await tx
        .update(resources)
        .set({ isActive: false, mergedInto: k, duplicateGroup: null, ...(p.fill.ein ? { ein: null } : {}), updatedBy: ACTOR, updatedAt: today })
        .where(eq(resources.id, x));
      const note = `Merged duplicate #${x} into this listing on ${today.toISOString().slice(0, 10)} (${ACTOR}).`;
      await tx
        .update(resources)
        .set({
          ...p.fill,
          duplicateGroup: null,
          internalNotes: [p.keep.internalNotes, note].filter(Boolean).join('\n'),
          updatedBy: ACTOR,
          updatedAt: today,
        })
        .where(eq(resources.id, k));
      // Older merges that pointed at the archived listing now point straight at the kept one.
      await tx.update(resources).set({ mergedInto: k }).where(eq(resources.mergedInto, x));
      await tx.update(discoveries).set({ resourceId: k }).where(eq(discoveries.resourceId, x));
    }
  });
  console.log(`\nDone: ${plans.length} listings archived and redirected.`);
}
client.close();
