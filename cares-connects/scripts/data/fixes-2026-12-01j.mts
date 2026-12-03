/**
 * One-off data fix (2026-12-01), approved by Melissa the same day: record where today's five merged
 * duplicates went (fixes-2026-12-01c), so their old addresses redirect (301) to the listing kept.
 * Needs migration 0011 (resources.merged_into). Each pair is found by exact name: the archived copy
 * must be the only archived listing with its name, and the kept one the only active listing with
 * its name. The 23 per-category 211 listings archived on Nov 30 are left as "no longer available"
 * pages: each covered both counties, so there's no single listing to send them to.
 *   npm run data -- scripts/data/fixes-2026-12-01j.mts            # dry run
 *   npm run data -- scripts/data/fixes-2026-12-01j.mts --apply    # make the change
 */
import { and, eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');

/** [archived copy, listing kept] */
const PAIRS: [string, string][] = [
  ['Consulate General of Mexico in Sacramento', 'Consulate General of Mexico in Sacramento (Legal Assistance and Protection Department)'],
  ['Whole Person Learning (HOPE, Housing Opportunities Providing Experience)', 'Whole Person Learning, Inc. (HOPE Transitional Housing for Youth)'],
  ['Sacramento Food Bank & Family Services (Diaper Bank)', 'Sacramento Food Bank & Family Services (Sacramento Diaper Bank)'],
  ['City of Refuge Sacramento', 'City of Refuge Sacramento (Refuge Housing)'],
  ['The Salvation Army of Sacramento Metro', 'The Salvation Army of Sacramento Metro (Utility and Rental Assistance)'],
];

function fail(msg: string): never {
  console.error(`STOPPED, nothing changed: ${msg}`);
  client.close();
  process.exit(1);
}

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
const plan: { from: number; to: number; label: string }[] = [];
for (const [gone, kept] of PAIRS) {
  const a = await db.select({ id: resources.id }).from(resources).where(and(eq(resources.name, gone), eq(resources.isActive, false)));
  const k = await db.select({ id: resources.id }).from(resources).where(and(eq(resources.name, kept), eq(resources.isActive, true)));
  if (a.length !== 1) fail(`expected one archived "${gone}", found ${a.length}`);
  if (k.length !== 1) fail(`expected one active "${kept}", found ${k.length}`);
  plan.push({ from: a[0].id, to: k[0].id, label: `"${gone}" -> "${kept}"` });
}
for (const p of plan) console.log(`REDIRECT #${p.from} -> #${p.to}  ${p.label}`);

if (!apply) {
  console.log('\nDry run only. Re-run with --apply to make these changes.');
  client.close();
  process.exit(0);
}
await db.transaction(async (tx) => {
  for (const p of plan) await tx.update(resources).set({ mergedInto: p.to }).where(eq(resources.id, p.from));
});
console.log('\nDone.');
client.close();
