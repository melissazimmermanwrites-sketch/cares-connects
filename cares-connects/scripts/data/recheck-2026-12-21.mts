/**
 * Weekly re-check (2026-12-21) of the oldest verified listings (verified date July 2026).
 * Checked against each program's own website under the three-month active-presence rule.
 *   - CONFIRMED: verified_at set to now, evidence appended to internal notes.
 *   - CANT CONFIRM: verification_status set to needs_verification, reason appended.
 * Each id is checked against an expected name before anything changes.
 * Not touched this run (our page fetches were refused by unanswered permission prompts, or the page
 * failed to load, so no fair check was possible): #1, #27, #38, #59, #61, #62, #63, #64, #65, #67 to #76,
 * #81, #82, #85, #92 to #95. They stay first in line for next week.
 *   npm run data -- scripts/data/recheck-2026-12-21.mts            # dry run
 *   npm run data -- scripts/data/recheck-2026-12-21.mts --apply    # make the changes
 */
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: recheck-2026-12-21.mts';
const now = new Date();
const P = 'Dec 21 2026 re-check:';

const EXPECT: Record<number, RegExp> = {
  77: /Rehabilitation/, 78: /Tax and Fee/, 79: /Employment Development/, 80: /Franchise Tax/, 83: /Small Business Advocate/,
  84: /Poison/, 86: /Counseling/, 87: /Guardian Scholars/, 88: /Project Rebound/, 89: /Victim Compensation/,
  90: /Homeless Assistance/, 91: /Housing Support/,
};

const CONFIRMED: Record<number, string> = {
  84: "calpoison.org/contact loads, hotline 1-800-222-1222 matches, footer 2026 copyright (UC Regents).",
  89: "victims.ca.gov/for-victims loads, Customer Service 800-777-9229 matches, modified Feb 19, 2026, 2026 copyright.",
  90: "CDSS page loads (2026 copyright, ACL 26-69 dated Oct 9, 2026). The page lists only the CDSS Housing and Homelessness Division, (916) 651-5155; our (888) 385-5160 is not on it (it is a county line); left as is, check which county number to show.",
  91: "CDSS page loads (2026 copyright, ACIN I-45-26 dated Oct 13, 2026, county contacts updated Oct 2026). Same phone note as #90: (888) 385-5160 is not on the CDSS page.",
  83: "calosba.ca.gov loads with 2026 copyright and success stories dated Dec 10, 2026. Our (877) 345-4633 was not found on the home page; check the contact page.",
  80: "FTB free tax help page loads, last updated 11/06/2026. The FTB VITA site locator is under maintenance and the page points to the IRS VITA locator; our (800) 852-5711 is not on the page. Tax-season figures are due for an update in January (to-do list).",
};

const CANT: Record<number, string> = {
  86: "csus.edu page loads and (916) 278-6252 matches, but no dated item on the page (needs something on or after Sep 21, 2026). Likely fine; a quick manual look should clear it.",
  87: "csus.edu page loads and (916) 278-6680 matches, but no dated item on the page. Likely fine; a quick manual look should clear it.",
  88: "csus.edu page loads and (916) 278-6794 matches, but no dated item on the page. Likely fine; a quick manual look should clear it.",
  77: "dor.ca.gov Students and Youth page loads but shows no phone (our (800) 952-5544 not on it) and its newest dated item is a Jul 2026 form name.",
  78: "cdtfa.ca.gov/tra loads and 1-888-324-2798 matches, but the newest dates are June 2025 and the copyright has no year.",
  79: "edd.ca.gov Jobs and Training page loads but shows no phone (our (916) 654-7799 not on it) and no dated item.",
};

console.log(`${apply ? 'APPLYING to' : 'Dry run against'} ${describeTarget(DATABASE_URL)}\n`);
const ids = [...Object.keys(CONFIRMED), ...Object.keys(CANT)].map(Number);
const rows = await db.select().from(resources).where(inArray(resources.id, ids));
let skipped = 0;
for (const id of ids) {
  const r = rows.find((x) => x.id === id);
  if (!r || !r.isActive || r.verificationStatus !== 'verified') {
    console.log(`SKIP #${id}: not an active verified listing (${r?.name ?? 'missing'}, ${r?.verificationStatus})`);
    skipped++;
    continue;
  }
  if (!EXPECT[id].test(r.name)) {
    console.log(`SKIP #${id}: name ${JSON.stringify(r.name)} does not match ${EXPECT[id]}`);
    skipped++;
    continue;
  }
  const ok = id in CONFIRMED;
  const note = `${P} ${ok ? `confirmed. ${CONFIRMED[id]}` : `could not confirm activity: ${CANT[id]}`}`;
  const set: Record<string, unknown> = { internalNotes: r.internalNotes ? `${r.internalNotes}\n${note}` : note };
  if (ok) set['verifiedAt'] = now;
  else set['verificationStatus'] = 'needs_verification';
  console.log(`#${id} ${r.name}: ${ok ? 'CONFIRMED' : 'NEEDS VERIFICATION'}`);
  console.log(`  verified_at BEFORE ${r.verifiedAt?.toISOString()} ${ok ? `AFTER ${now.toISOString()}` : '(unchanged)'}`);
  if (!ok) console.log(`  verification_status BEFORE ${r.verificationStatus} AFTER needs_verification`);
  console.log(`  internal_notes ADD ${JSON.stringify(note)}`);
  if (apply) await db.update(resources).set({ ...set, updatedBy: BY, updatedAt: now }).where(eq(resources.id, id));
}
console.log(`\n${Object.keys(CONFIRMED).length} confirmed, ${Object.keys(CANT).length} to needs verification, ${skipped} skipped. ${apply ? 'Done.' : 'Dry run only. Re-run with --apply.'}`);
client.close();
