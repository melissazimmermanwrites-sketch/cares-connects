/**
 * Weekly re-check (2026-12-28) of the oldest verified listings (verified date July 2026), plus #107,
 * which this week's Aging Adult research found with an old website and phone.
 * Checked against each program's own website (or, where noted, a dated mention elsewhere) under the
 * three-month active-presence rule (activity on or after Sep 28, 2026).
 *   - CONFIRMED: verified_at set to now, evidence appended to internal notes.
 *   - CANT CONFIRM: verification_status set to needs_verification, reason appended.
 *   - FIX: small, plainly wrong details (old website, outdated phone, missing address) under
 *     Melissa's small-edit permission (Dec 4). Before and after values are printed.
 * Each id is checked against an expected name before anything changes.
 *   npm run data -- scripts/data/recheck-2026-12-28.mts            # dry run
 *   npm run data -- scripts/data/recheck-2026-12-28.mts --apply    # make the changes
 */
import { eq, inArray } from 'drizzle-orm';
import { client, db, DATABASE_URL } from '../../src/server/db/client';
import { describeTarget } from '../../src/server/db/migration-plan';
import { resources } from '../../src/server/db/schema';

const apply = process.argv.includes('--apply');
const BY = 'data-fix: recheck-2026-12-28.mts';
const now = new Date();
const P = 'Dec 28 2026 re-check:';

const EXPECT: Record<number, RegExp> = {
  1: /100 Black Men/, 27: /3Strands/, 38: /Acres of Hope/, 59: /Assistance League/, 61: /Auburn Area Recreation/,
  62: /Auburn Senior Center/, 63: /Bayanihan/, 64: /BenefitsCal/, 65: /Bereavement Network/, 67: /Big Brothers Big Sisters/,
  68: /Birth & Beyond/, 69: /Bishop Gallegos/, 70: /Boys & Girls Club of Placer/, 71: /Boys & Girls Clubs of Greater Sacramento/,
  72: /Bridges Professional/, 73: /^CalFresh/, 74: /California Capital Financial/, 75: /CalAIM Community Supports/,
  76: /Department of Rehabilitation/, 81: /Indian Heritage Center/, 82: /California Indian Legal Services/,
  85: /California Rural Legal Assistance Foundation/, 92: /Welfare-to-Work Employment/, 93: /Welfare-to-Work Transportation/,
  94: /Capital Pro Bono/, 95: /CASA of Placer/, 96: /Center for Employment Opportunities/, 97: /Center for Fathers and Families/,
  98: /Alcoholics Anonymous/, 99: /^CEPS/, 107: /City of Roseville \(Maidu/,
};

const CONFIRMED: Record<number, string> = {
  1: "100blackmensac.org/events lists the Youth and Parents Conference, February 2027 (page modified Dec 3, 2026); programs page still describes Mentoring the 100 Way; (916) 252-6053 matches.",
  27: "3sgf.org blog post Oct 6, 2026 (Impact100 grant for The Table) and press post Oct 29, 2026. Footer main line is (916) 365-2606; our (916) 338-8879 was not seen (the employment page would not load). Phone question is on the Dec 28 review sheet.",
  38: "acresofhopeonline.org shows Copyright 2026 and a 2026 year-end appeal; (530) 878-8030 matches. Site shows only PO Box 238, Auburn 95604, not the street address; address question is on the Dec 28 review sheet.",
  59: "assistanceleague.org chapter thrift shop page shows Copyright 2026; (530) 885-1982 matches; old chapters. URL redirects there (website and address fixed below). Hours Tue to Sat 11 to 4.",
  61: "auburnrec.com board meetings page lists Oct 29, Nov 6, Nov 17 and Dec 16, 2026 meetings (modified Dec 17, 2026); (530) 885-8461 matches; Youth Assistance Fund still described.",
  62: "auburnseniorcenter.com/activities posts December 2026 and January 2027 newsletters; (530) 823-8172 and address match (footer still says 2025).",
  63: "bayanihanclinic.com lists clinic dates Dec 12 and 19, 2026 (telehealth) and Jan 9 and 16, 2027; (916) 234-6773, address and Saturday hours match.",
  64: "benefitscal.com would not load for our checker; Sacramento County CalFresh page still directs people to BenefitsCal.com, and a status site shows the portal in use Dec 27 to 28, 2026. State portal, no phone.",
  65: "griefhelpsacramento.com contact and about pages show 2026 copyright and a networking event Jan 20, 2027; (916) 557-5882 matches.",
  67: "bbbs-sac.org lists the 2026 Fall Gala on Oct 3, 2026; (916) 646-9300 and address match.",
  68: "birth-beyondfrc.com/calendars has October 2026 calendars for several FRC sites; (916) 244-1906 matches.",
  70: "bgcplacercounty.org shows Copyright 2026 and a Thanksgiving Break Camp Nov 23 to 25, 2026; (530) 889-2273 matches.",
  71: "bgcsac.org contact page shows 2026 copyright; (916) 392-1350 and address match.",
  72: "bridgesinc.net home and outpatient pages show 2026 copyright; (916) 450-0700 matches; address added below from its own site. Outpatient line 916-647-5343.",
  73: "CDSS CalFresh outreach page shows Copyright 2026; calfresh.dss.ca.gov/food/index.html shows 877-847-3663. Our www.cdss.ca.gov/calfresh link returned a server error once; left as is, check again next run.",
  74: "Own site footer says 2025; IBank Participating Lender List current as of Oct 7, 2026 lists California Capital; (916) 442-1729 and address match.",
  75: "Current DHCS Enhanced Care Management and Community Supports page modified Sep 1, 2026 (website fixed below; the old CalAIM/Pages URL is from the retired site). (888) 452-8609 is the Medi-Cal Managed Care Ombudsman line, shown on the DHCS Ombudsman page (modified Oct 9, 2026). DHCS news Dec 21, 2026: Short-Term Post-Hospitalization Housing ends Jan 1, 2027.",
  76: "dor.ca.gov contact page links DOR Office Contact Info 10.15.2026; 1-800-952-5544 matches. No Sacramento District office address checked.",
  81: "cihcfoundation.org footer Copyright 2026; (916) 324-0971 (museum store line) and address match.",
  82: "Native News Online, Oct 23, 2026: CILS sued the National Archives on Oct 20, 2026; calindian.org central office page shows (916) 978-0960 and 106 K St, Suite 300.",
  85: "crlaf.org footer Copyright 2026; Sacramento Refugee Coalition directory entry updated Nov 13, 2026; (916) 446-7904 and address match.",
  92: "Sacramento DHA CalWORKs page links the CalWORKs Program Fact Sheet October 2026. The WTW page lists 1-800-560-0976, not our (916) 874-3100 (phone fixed below). Placer side not checked.",
  93: "Same DHA October 2026 fact sheet; 1-800-560-0976 matches. Transportation help is described on the WTW page, not the CalWORKs page (website fixed below). Placer side not checked.",
  94: "capitalprobono.org footer Copyright 2026; (916) 551-2102 matches. Own site address 1860 Howe Ave, Suite 130, Sacramento 95825.",
  95: "casaconnects.org locations page modified Oct 13, 2026; November 2026 newsletter; (530) 887-1006 matches.",
  96: "ceoworks.org/news has items dated Nov 25, 2026; (916) 794-4526 and address match.",
  97: "Sacramento365 lists CFF Dad Night Oct 29 and Dec 10, 2026 and weekly parenting classes through Dec 31, 2026; (916) 568-3237 and address match.",
  98: "aasacramento.org events calendar shows December 2026 events and a Dec 31, 2026 Alcathon; hotline (916) 454-1100 matches.",
  99: "cepsonline.org footer Copyright 2026; (916) 348-1890 and address match.",
  107: "roseville.ca.gov seniors and FAB pages show Copyright 2026 and the FAB September to October 2026 newsletter; the old roseville.ca.us address is a legacy URL and (916) 774-5950 is on no current page (website and phone fixed below; FAB Coordinator line from the educational presentations page). Citizen Portal, Nov 3, 2026: FAB is renamed Senior Connections from Jan 1, 2027; update the listing name and text after that date.",
};

const CANT: Record<number, string> = {
  69: "bgmhsacramento.org: newest dated item is the Charity Dinner on Sep 13, 2026 and a Spring 2026 PDF; footer Copyright 2018; nothing found dated Sep 28, 2026 or later. (916) 395-9370 still on its contact page; a call should clear it.",
};

const FIX: Record<number, Partial<Record<'website' | 'phone' | 'address', string>>> = {
  59: { website: 'https://www.assistanceleague.org/chapter/greaterplacer/thrift-shop', address: '1263 Grass Valley Highway, Auburn, CA 95603' },
  72: { address: '3600 Power Inn Road, Suite C, Sacramento, CA 95826' },
  75: { website: 'https://www.dhcs.ca.gov/calaim-transforming-medi-cal/enhanced-care-management-and-community-supports/' },
  92: { phone: '(800) 560-0976' },
  93: { website: 'https://ha.saccounty.gov/content/ha/us/en/benefits/WTW.html' },
  107: { website: 'https://www.roseville.ca.gov/prl/parks_recreation/programs_classes/adults/fab.php', phone: '(916) 774-5970' },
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
  const fix = FIX[id] ?? {};
  const fixText = Object.entries(fix).map(([k, v]) => `${k} was ${JSON.stringify((r as Record<string, unknown>)[k] ?? null)}, now ${JSON.stringify(v)}`).join('; ');
  const note = `${P} ${ok ? `confirmed. ${CONFIRMED[id]}` : `could not confirm activity: ${CANT[id]}`}${fixText ? ` Small-edit fix: ${fixText}.` : ''}`;
  const set: Record<string, unknown> = { ...fix, internalNotes: r.internalNotes ? `${r.internalNotes}\n${note}` : note };
  if (ok) set['verifiedAt'] = now;
  else set['verificationStatus'] = 'needs_verification';
  console.log(`#${id} ${r.name}: ${ok ? 'CONFIRMED' : 'NEEDS VERIFICATION'}`);
  console.log(`  verified_at BEFORE ${r.verifiedAt?.toISOString()} ${ok ? `AFTER ${now.toISOString()}` : '(unchanged)'}`);
  if (!ok) console.log(`  verification_status BEFORE ${r.verificationStatus} AFTER needs_verification`);
  for (const [k, v] of Object.entries(fix)) console.log(`  ${k} BEFORE ${JSON.stringify((r as Record<string, unknown>)[k] ?? null)} AFTER ${JSON.stringify(v)}`);
  if (id === 75) console.log(`  services (unchanged, for review): ${JSON.stringify(r.services)}`);
  console.log(`  internal_notes ADD ${JSON.stringify(note)}`);
  if (apply) await db.update(resources).set({ ...set, updatedBy: BY, updatedAt: now }).where(eq(resources.id, id));
}
console.log(`\n${Object.keys(CONFIRMED).length} confirmed, ${Object.keys(CANT).length} to needs verification, ${Object.keys(FIX).length} with small fixes, ${skipped} skipped. ${apply ? 'Done.' : 'Dry run only. Re-run with --apply.'}`);
client.close();
