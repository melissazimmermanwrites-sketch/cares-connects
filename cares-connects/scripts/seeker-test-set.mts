/**
 * Seeker test set (PR1): 50 searches written the way people type them, each with the live
 * listing ids that count as a best fit. A search passes when any of them is in the top 5.
 *
 *   npm run data -- scripts/seeker-test-set.mts https://caresconnects.org
 *
 * Read-only (GET /api/resources only, which never writes a search record). Prints each
 * search, its top 5 ids and the pass rate. Exits 0 either way: this measures matching
 * quality for the Scorecard; the post-deploy search check (search-check.mts) is the gate.
 * Ids are live ids (they differ from a local seed). Re-check expected ids when listings
 * are merged or archived. Set Dec 22, 2026.
 *
 * The 50 SEEKER_CASES are the Scorecard number. HARDER_CASES (added Dec 29, 2026) are scored
 * separately: misspellings, one-word searches, more Spanish, and everyday names for programs.
 * Their expected listings were picked from listing text before the matching fixes were written.
 */

export interface SeekerCase {
  q: string;
  /** Live listing ids that are a best fit. Any one in the top 5 passes. */
  expect: number[];
  /** What kind of seeker search this is. */
  kind: string;
}

export const SEEKER_CASES: SeekerCase[] = [
  // Caregivers (most often the woman in the family doing the search)
  { kind: 'caregiver', q: 'assisted living for my mom in Roseville', expect: [40, 42, 282, 391, 128, 387] },
  { kind: 'caregiver', q: 'my dad has dementia and i need help caring for him', expect: [49, 128, 40] },
  { kind: 'caregiver', q: 'in home care for elderly parent sacramento', expect: [335, 346, 75, 40, 344] },
  { kind: 'caregiver', q: 'respite care for caregivers placer', expect: [128, 49, 40, 282] },
  { kind: 'caregiver', q: 'meals on wheels for my grandma', expect: [221, 388] },
  { kind: 'caregiver', q: 'adult day care elk grove', expect: [566, 568, 36, 40, 128, 230] },
  { kind: 'caregiver', q: 'medicare help for my mother', expect: [41, 40] },
  { kind: 'caregiver', q: 'nursing home complaint', expect: [42, 330, 344, 282] },
  { kind: 'caregiver', q: 'get paid to take care of my mom', expect: [281, 335, 286, 346] },
  { kind: 'caregiver', q: 'ride to doctor appointment for seniors', expect: [389, 429, 35, 43, 226] },
  { kind: 'caregiver', q: 'home repairs for seniors', expect: [313, 148, 166, 310, 309, 296] },
  // Housing
  { kind: 'housing', q: 'need help paying rent this month', expect: [447, 412, 410, 90, 91, 343, 444, 420, 416] },
  { kind: 'housing', q: 'homeless shelter roseville', expect: [322, 440, 171] },
  { kind: 'housing', q: 'section 8 housing sacramento', expect: [361] },
  { kind: 'housing', q: 'getting evicted what do i do', expect: [202, 204, 538, 175, 94] },
  { kind: 'housing', q: 'low income apartments placer county', expect: [228, 323, 285, 310, 279] },
  { kind: 'housing', q: 'sleeping in my car need somewhere safe', expect: [373, 466, 448, 458, 213, 440, 322, 171, 342] },
  { kind: 'housing', q: 'veteran housing help', expect: [461, 245, 546, 354, 294] },
  { kind: 'housing', q: 'furniture for new apartment', expect: [149, 167, 403, 439, 410] },
  // Bills
  { kind: 'bills', q: 'Need help asap paying my pg&e and smud bills', expect: [119, 365, 447, 144] },
  { kind: 'bills', q: 'Pge shut offnotice', expect: [119, 365, 447, 144, 309, 310] },
  { kind: 'bills', q: 'cant pay my electric bill roseville', expect: [309, 310, 444] },
  { kind: 'bills', q: 'free tax help', expect: [460, 31, 238, 80] },
  // Food
  { kind: 'food', q: 'food bank near me', expect: [356, 505, 525, 526, 512] },
  { kind: 'food', q: 'free groceries auburn', expect: [506, 507, 505, 509, 510, 445, 413] },
  { kind: 'food', q: 'hot meal tonight sacramento', expect: [213, 458, 448] },
  { kind: 'food', q: 'calfresh application', expect: [73, 64, 356] },
  { kind: 'food', q: 'diapers and formula for my baby', expect: [359, 356, 144, 145] },
  // Jobs
  { kind: 'jobs', q: 'looking for a job sacramento', expect: [355, 164, 79, 160, 96, 146] },
  { kind: 'jobs', q: 'job training for single moms', expect: [497, 481, 160, 27, 92, 165, 355] },
  { kind: 'jobs', q: 'free clothes for job interview', expect: [134, 439, 481, 480] },
  // Mental health and substance use
  { kind: 'mental health', q: 'therapist for my teenager', expect: [193, 430, 278, 261, 318, 154, 206] },
  { kind: 'mental health', q: 'anxiety and depression counseling low cost', expect: [86, 484, 206, 193, 57, 400, 199] },
  { kind: 'substance use', q: 'my son is using drugs', expect: [154, 162, 341, 276, 434, 485, 72] },
  { kind: 'substance use', q: 'detox near me', expect: [482, 485, 467, 341, 276, 162] },
  { kind: 'substance use', q: 'aa meetings roseville', expect: [45, 98] },
  // Crisis language
  { kind: 'crisis', q: 'i want to kill myself', expect: [29, 483, 126, 272, 337] },
  { kind: 'crisis', q: 'my boyfriend hit me and i need to leave', expect: [474, 475, 476, 422, 423, 235, 236, 246] },
  // Spanish
  { kind: 'spanish', q: 'ayuda con comida', expect: [356, 505, 525, 526, 213] },
  { kind: 'spanish', q: 'necesito ayuda con la renta', expect: [447, 412, 90, 91, 410] },
  { kind: 'spanish', q: 'abogado gratis inmigracion', expect: [358, 257, 500, 122, 220, 456, 116, 185] },
  { kind: 'spanish', q: 'clinica gratis sacramento', expect: [63, 177, 188, 393, 339, 264, 136] },
  // Health, legal, transportation, benefits, family
  { kind: 'health', q: 'free dental clinic sacramento', expect: [549, 136, 339, 367, 264, 256] },
  { kind: 'health', q: 'medi-cal application', expect: [223, 64, 118] },
  { kind: 'legal', q: 'free legal help eviction', expect: [202, 204, 94, 538, 353] },
  { kind: 'transportation', q: 'paratransit sacramento', expect: [372, 263] },
  { kind: 'veterans', q: 'va benefits help placer', expect: [294, 546, 216] },
  { kind: 'family', q: 'childcare assistance', expect: [140, 141, 343, 280, 92, 145, 471] },
  { kind: 'family', q: 'help for my autistic son', expect: [46, 471, 135, 457, 436, 454] },
  { kind: 'family', q: 'foster care support', expect: [95, 124, 473, 176, 266, 336, 103] },
];

/** Harder searches, scored separately from the 50. */
export const HARDER_CASES: SeekerCase[] = [
  // One word, or the everyday name for a program
  { kind: 'one word', q: 'rehab', expect: [162, 276, 304, 341, 368, 369, 385, 434, 467, 485, 72] },
  { kind: 'one word', q: 'food stamps', expect: [73, 64, 343, 280] },
  { kind: 'one word', q: 'snap', expect: [73, 64, 343, 280] },
  { kind: 'one word', q: 'section8 roseville', expect: [323, 285] },
  { kind: 'one word', q: 'cash assistance', expect: [343, 280, 64] },
  { kind: 'one word', q: 'winter shelter folsom', expect: [535] },
  { kind: 'one word', q: 'ged classes', expect: [299, 197, 254, 383] },
  // Misspelled
  { kind: 'misspelled', q: 'homless shelter sacramento', expect: [448, 466, 540, 342, 363, 373, 458, 213] },
  { kind: 'misspelled', q: 'couseling for depression', expect: [206, 193, 57, 400, 199, 86, 484, 362, 340, 273] },
  { kind: 'misspelled', q: 'help for my mom with alzhiemers', expect: [568, 566, 128, 49, 40] },
  { kind: 'misspelled', q: 'hotel vouthcher', expect: [90, 91] },
  { kind: 'misspelled', q: 'food bank rosevile', expect: [505, 508, 523, 420] },
  { kind: 'misspelled', q: 'suiside help', expect: [29, 483, 126, 272, 337] },
  // Spanish
  { kind: 'spanish', q: 'violencia doméstica', expect: [474, 475, 422, 423, 235, 236, 246, 370] },
  { kind: 'spanish', q: 'quiero morir', expect: [29, 483, 126, 272, 337] },
  { kind: 'spanish', q: 'mi esposo me pega', expect: [474, 475, 422, 423, 235, 236, 246] },
  { kind: 'spanish', q: 'pañales para mi bebé', expect: [359, 356, 420, 144, 206, 232, 252] },
  { kind: 'spanish', q: 'abogado de inmigración', expect: [358, 257, 500, 122, 220, 456, 116, 185] },
  { kind: 'spanish', q: 'guardería para mi hijo', expect: [328, 92, 144, 395, 214, 114] },
  { kind: 'spanish', q: 'busco trabajo', expect: [355, 164, 79, 160, 58, 146, 159] },
  { kind: 'spanish', q: 'ayuda para pagar la luz', expect: [119, 309, 365, 447, 144] },
  // Family and caregiving
  { kind: 'family', q: 'daycare for my toddler', expect: [328, 92, 144, 395, 114] },
  { kind: 'caregiver', q: 'adult daycare for my dad', expect: [566, 128, 560] },
  { kind: 'caregiver', q: 'hospice for my dad', expect: [131, 147, 189, 191, 405] },
  { kind: 'caregiver', q: 'wheelchair ramp for my mom', expect: [33, 313, 295, 296, 297] },
  // Situations
  { kind: 'substance use', q: 'my husband drinks too much', expect: [45, 98, 162, 276, 341, 404, 434, 485, 72] },
  { kind: 'bills', q: 'they turned off my electricity', expect: [119, 309, 365, 447, 144] },
  { kind: 'legal', q: 'restraining order against my ex', expect: [291, 374, 235, 474, 422, 370] },
  { kind: 'legal', q: 'expunge my record', expect: [267, 268, 350, 351, 94, 321] },
  { kind: 'health', q: 'free glasses', expect: [210, 212, 264, 402] },
];

interface Result {
  id: number;
  name: string;
}

export function passes(c: SeekerCase, topIds: number[]): boolean {
  return topIds.slice(0, 5).some((id) => c.expect.includes(id));
}

/** Runs one list of searches; returns how many passed. */
export async function runCases(base: string, cases: SeekerCase[]): Promise<number> {
  let passed = 0;
  const failures: string[] = [];
  for (const c of cases) {
    const res = await fetch(`${base}/api/resources?${new URLSearchParams({ q: c.q })}`);
    const results = res.ok ? ((await res.json()) as Result[]) : [];
    const top = results.slice(0, 5).map((r) => r.id);
    const ok = passes(c, top);
    if (ok) passed++;
    else failures.push(c.q);
    console.log(`${ok ? 'ok  ' : 'MISS'}  [${c.kind}] ${c.q}  top 5: ${top.join(', ') || 'none'} (${results.length} results)`);
  }
  const rate = Math.round((passed / cases.length) * 100);
  console.log(`\n${passed} of ${cases.length} searches have a best-fit listing in the top 5 (${rate}%)`);
  if (failures.length) console.log(`Misses:\n  ${failures.join('\n  ')}`);
  return passed;
}

async function main(): Promise<void> {
  const base = (process.argv[2] ?? 'http://localhost:4311').replace(/\/$/, '');
  console.log('Seeker test set (the Scorecard number)\n');
  await runCases(base, SEEKER_CASES);
  console.log('\nHarder searches (scored separately)\n');
  await runCases(base, HARDER_CASES);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
