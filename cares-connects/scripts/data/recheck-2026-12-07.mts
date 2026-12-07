/**
 * Weekly re-check (2026-12-07) of the oldest verified listings (all set to July 2026 on Dec 5).
 * Checked against each org's own website under the three-month active-presence rule.
 *   - CONFIRMED: verified_at set to now, evidence appended to internal notes.
 *   - CANT CONFIRM: verification_status set to needs_verification, reason appended.
 *   - #51: phone fixed to the helpline on the org's own site (small-edit permission).
 * Not touched this run (our page fetches were blocked, so no fair check was possible): #1, #27, #38.
 *   npm run data -- scripts/data/recheck-2026-12-07.mts            # dry run
 *   npm run data -- scripts/data/recheck-2026-12-07.mts --apply    # make the changes
 */
import { inArray } from 'drizzle-orm';
import { eq } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: recheck-2026-12-07.mts';
const now = new Date();
const P = 'Dec 7 2026 re-check:';

const CONFIRMED: Record<number, string> = {
  5: '211sacramento.org statistics page lists Sep to Nov 2026 reports, 2026 copyright.',
  22: '211connectingpoint.org "Winter Weather Resources 2026-2027" page, modified Oct 23, 2026, 2026 copyright.',
  28: 'ucanr.edu Placer 4-H pages show 2026 copyright; phone (530) 889-7386 matches.',
  29: 'wellspacehealth.org news post on 988 Day dated Nov 12, 2026.',
  31: 'taxaide.aarpfoundation.org shows 2027 Tax-Aide season; phone matches.',
  35: 'accsv.org transportation page modified Dec 4, 2026, 2026 copyright; phone matches.',
  36: 'accsv.org about page modified Nov 24, 2026, 2026 copyright; phone matches.',
  37: 'aofund.org news posts Sep to Nov 2026; contact page shows 844-677-3863 (modified Sep 21, 2026).',
  40: 'agencyonaging4.org 2026 copyright; phones match.',
  41: 'HICAP page loads with 2026 copyright. Local counseling is by HICAP Services of Northern California, (916) 376-8915 (on review sheet).',
  42: 'Ombudsman page 2026 copyright; phone matches.',
  43: 'Transportation page 2026 copyright; phone matches.',
  44: 'City of Sacramento City Express Jul 28, 2026 shows fall cohort Sep 1 to Nov 18, 2026; Oct 2026 fundraiser recap on alchemistcdc.org; phone matches.',
  46: 'altaregional.org events calendar lists orientations Oct 29 to Dec 14, 2026; community meeting notice Nov 4, 2026; phone matches.',
  47: 'Same ACRC evidence as #46. Transition and adult services page is altaregional.org/adulthood.',
  49: 'alz.org/norcal 2026 copyright, Dec 2026 match campaign; helpline matches.',
  50: 'afsp.org chapter page 2026 copyright, events Dec 11 to 22, 2026.',
  54: 'acacsac.us 2026 copyright; phone matches. State certification on site shows exp 6/30/2026; check renewal.',
  55: 'antirecidivism.org news posts Sep 29 and Oct 30, 2026; phone on contact page matches.',
  58: 'asianresources.org job center and contact pages 2026 copyright; phone matches.',
};

const CANT: Record<number, string> = {
  32: 'no dated activity on or after Sep 7, 2026 found (scholarship page undated; last dated item Aug 2026).',
  33: 'org active (RFP page updated Oct 12, 2026), but device lending appears to have moved to regional Device Lending and Demonstration Centers; listed page and 800 number not confirmed. On review sheet.',
  45: 'site up but newest dated item is a Jul 28, 2026 business meeting; nothing dated on or after Sep 7, 2026.',
  51: 'site footer 2023, no dated activity found. Phone changed to the 24-hour helpline shown on sacramentona.org.',
  52: 'amihousing.org would not load (only a stored copy with 2024 copyright); activity and phone not confirmed. Call to confirm.',
  53: 'same as #52: amihousing.org would not load; TAY housing not confirmed.',
  57: 'apccounseling.org home and contact pages returned errors (only a stored, undated services page); activity and phone not confirmed.',
};

const PHONE_FIX: Record<number, { from: string; to: string }> = { 51: { from: '(877) 623-6363', to: '(800) 600-4673' } };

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
  const ok = id in CONFIRMED;
  const note = `${P} ${ok ? `confirmed. ${CONFIRMED[id]}` : `could not confirm activity: ${CANT[id]}`}`;
  const set: Record<string, unknown> = { internalNotes: r.internalNotes ? `${r.internalNotes}\n${note}` : note };
  if (ok) set['verifiedAt'] = now;
  else set['verificationStatus'] = 'needs_verification';
  const fix = PHONE_FIX[id];
  if (fix) {
    if (r.phone === fix.from) set['phone'] = fix.to;
    else (console.log(`  SKIP #${id} phone: current ${JSON.stringify(r.phone)}`), skipped++);
  }
  console.log(`#${id} ${r.name}: ${ok ? 'CONFIRMED' : 'NEEDS VERIFICATION'}`);
  console.log(`  verified_at BEFORE ${r.verifiedAt?.toISOString()} ${ok ? `AFTER ${now.toISOString()}` : '(unchanged)'}`);
  if (!ok) console.log(`  verification_status BEFORE ${r.verificationStatus} AFTER needs_verification`);
  if (set['phone']) console.log(`  phone BEFORE ${JSON.stringify(r.phone)} AFTER ${JSON.stringify(set['phone'])}`);
  console.log(`  internal_notes ADD ${JSON.stringify(note)}`);
  if (apply) await db.update(resources).set({ ...set, updatedBy: BY, updatedAt: now }).where(eq(resources.id, id));
}
console.log(`\n${Object.keys(CONFIRMED).length} confirmed, ${Object.keys(CANT).length} to needs verification, ${skipped} skipped. ${apply ? 'Done.' : 'Dry run only. Re-run with --apply.'}`);
client.close();
