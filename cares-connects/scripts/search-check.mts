/**
 * Search check: runs real searches against a running CARES site and checks the results.
 *
 *   npm run data -- scripts/search-check.mts http://localhost:4311
 *   npm run data -- scripts/search-check.mts https://caresconnects.org
 *
 * Read-only (GET requests only). Exits 1 if any case fails. Add a case whenever a search
 * comes back wrong, so it can't quietly break again.
 */

interface Result {
  name: string;
  categories: { slug: string }[];
}

interface Case {
  q: string;
  /** Pass a county the way the dropdown does. */
  county?: string;
  /** At least this many results. */
  min?: number;
  /** At most this many results. */
  max?: number;
  /** One of these names (substring, case-insensitive) must appear in the first `within` results. */
  includeAny?: string[];
  within?: number;
  /** The first result's name must contain this. */
  first?: string;
  /** The first result must be in this category. */
  firstCategory?: string;
  /** None of these names may appear anywhere. */
  exclude?: string[];
  /** Why this case exists. */
  note: string;
}

export const CASES: Case[] = [
  {
    q: 'diapers in roseville',
    min: 3,
    includeAny: ['St. Vincent de Paul'],
    note: 'Place in the search narrows to Placer',
  },
  { q: 'diapers', min: 5, includeAny: ['Sacramento Food Bank'], note: 'Plural matches singular' },
  {
    q: 'food pantry roseville',
    min: 3,
    includeAny: ['St. Vincent de Paul', 'Salvation Army'],
    note: 'Words, not one phrase',
  },
  {
    q: 'food pantry lincoln',
    min: 2,
    includeAny: ['St. James', 'Salt Mine'],
    note: 'Lincoln is in Placer',
  },
  {
    q: 'food pantry loomis',
    min: 2,
    first: 'Loomis',
    note: 'A typed town ranks its own listings first',
  },
  {
    q: 'food lincoln',
    min: 3,
    includeAny: ['Salt Mine', 'Lincoln Amazing Grace'],
    within: 3,
    note: 'Town beats the rest of the county',
  },
  {
    q: 'food foresthill',
    min: 2,
    includeAny: ['Lord Sabaoth'],
    within: 3,
    note: 'Small foothill town (Auburn Interfaith and Feeding the Foothills also serve Foresthill)',
  },
  {
    q: 'help paying rent sacramento',
    min: 3,
    includeAny: ['St. Vincent de Paul', 'Salvation Army'],
    within: 10,
    note: 'Filler words ignored',
  },
  { q: 'rent', min: 10, exclude: ['Parenting'], note: '"rent" must not match "parent"' },
  {
    q: 'my husband hits me',
    min: 3,
    firstCategory: 'crisis-help-lines',
    includeAny: ['WEAVE', 'Stand Up Placer'],
    within: 15,
    note: 'Violence wording reaches DV help, crisis lines first',
  },
  {
    q: 'i want to die',
    min: 2,
    firstCategory: 'crisis-help-lines',
    includeAny: ['988'],
    within: 5,
    note: 'Self-harm wording puts crisis lines first',
  },
  {
    q: 'i am hungry',
    min: 3,
    includeAny: ['Loaves & Fishes', 'Meals on Wheels'],
    within: 20,
    note: 'Everyday wording finds Food',
  },
  {
    q: 'i have nowhere to sleep',
    min: 3,
    includeAny: ['Gathering Inn', 'Sacramento Steps Forward', 'Salvation Army'],
    within: 30,
    note: 'Everyday wording finds shelter',
  },
  {
    q: 'i am getting evicted',
    min: 3,
    includeAny: ['Legal Services of Northern California', 'St. Vincent de Paul'],
    within: 30,
    note: 'Eviction wording finds housing help',
  },
  { q: 'detox sacramento', min: 1, includeAny: ['WellSpace'], note: 'Detox in Sacramento' },
  {
    q: 'eviction help',
    min: 1,
    includeAny: ['Legal Services of Northern California'],
    note: 'Eviction defense',
  },
  { q: 'Roseville Home Start', first: 'Roseville Home Start', note: 'Exact name first' },
  { q: 'Loaves & Fishes', first: 'Loaves', note: 'Exact name with an ampersand' },
  {
    q: 'Sacramento Food Bank',
    first: 'Sacramento Food Bank',
    note: 'Name beats incidental mentions',
  },
  {
    q: 'free tax help',
    min: 2,
    includeAny: ['United Way', 'AARP', 'MyFreeTaxes'],
    note: 'Tax prep',
  },
  {
    q: 'electric bill sacramento',
    min: 1,
    includeAny: ['SMUD', 'Sacramento Municipal Utility', 'Community Resource Project'],
    within: 15,
    note: 'Utility help',
  },
  {
    q: 'Need help asap paying my pg&e and smud bills',
    min: 2,
    includeAny: ['Community Resource Project', 'Sacramento Municipal Utility', 'Salvation Army of Sacramento Metro (Utility'],
    within: 5,
    note: 'Real zero-result search (S2): PG&E spelling, urgency words, long sentence',
  },
  {
    q: 'Pge shut offnotice',
    min: 2,
    includeAny: ['Community Resource Project', 'Sacramento Municipal Utility', 'Salvation Army of Sacramento Metro (Utility'],
    within: 5,
    note: 'Real zero-result search (S2): pge, run-on "offnotice"',
  },
  {
    q: 'shut off notice',
    min: 2,
    includeAny: ['Sacramento Municipal Utility', 'Salvation Army of Sacramento Metro (Utility'],
    within: 5,
    note: 'Shut off, shut-off and shutoff are one word',
  },
  {
    q: 'pg&e bill help roseville',
    min: 1,
    includeAny: ['Project GO'],
    within: 5,
    note: 'PG&E is the Placer utility; Project GO runs HEAP there',
  },
  {
    q: 'lawyer',
    min: 3,
    includeAny: ['Legal Services of Northern California'],
    within: 30,
    note: 'Everyday word for legal help',
  },
  { q: 'rehab', min: 5, firstCategory: 'substance-abuse-and-recovery', note: 'One word, found nothing before Dec 29' },
  { q: 'food stamps', min: 2, includeAny: ['CalFresh'], within: 3, note: 'Everyday name for CalFresh' },
  { q: 'child care assistance', min: 2, includeAny: ['CalWORKs'], within: 5, note: 'Child care and childcare are one word' },
  { q: 'homless shelter sacramento', min: 3, includeAny: ['Center of Hope', 'Volunteers of America'], within: 5, note: 'Misspelled need' },
  { q: 'food bank rosevile', min: 2, includeAny: ['Feeding the Foothills'], note: 'Misspelled town' },
  { q: 'suiside help', min: 2, firstCategory: 'crisis-help-lines', includeAny: ['988'], within: 5, note: 'Misspelled crisis wording' },
  { q: 'quiero morir', min: 2, firstCategory: 'crisis-help-lines', includeAny: ['988'], within: 5, note: 'Self-harm wording in Spanish' },
  { q: 'mi esposo me pega', min: 3, firstCategory: 'crisis-help-lines', includeAny: ['WEAVE', 'Stand Up Placer'], within: 15, note: 'Violence wording in Spanish' },
  { q: 'violencia doméstica', min: 3, includeAny: ['National Domestic Violence Hotline', 'WEAVE'], within: 5, note: 'Accents and Spanish' },
  { q: '(916) 551-2150', min: 1, includeAny: ['Legal Services of Northern California'], within: 2, note: 'A phone number finds its listing' },
  { q: 'narcan', min: 1, includeAny: ['Harm Reduction', 'SANE'], note: 'Overdose prevention' },
  { q: 'veterans roseville', min: 2, note: 'Veterans in Placer' },
  { q: 'food', county: 'placer', min: 5, note: 'Dropdown county' },
  {
    q: 'food in roseville',
    county: 'sacramento',
    min: 1,
    note: 'Dropdown county wins over typed place',
  },
  { q: 'help', min: 50, note: 'Filler-only search shows everything' },
  { q: 'xyzzy', max: 0, note: 'Nonsense finds nothing' },
];

function hasName(results: Result[], names: string[], within: number): boolean {
  const top = results.slice(0, within).map((r) => r.name.toLowerCase());
  return names.some((n) => top.some((name) => name.includes(n.toLowerCase())));
}

export function check(c: Case, results: Result[]): string[] {
  const problems: string[] = [];
  if (c.min !== undefined && results.length < c.min)
    problems.push(`${results.length} results, expected at least ${c.min}`);
  if (c.max !== undefined && results.length > c.max)
    problems.push(`${results.length} results, expected at most ${c.max}`);
  if (c.includeAny && !hasName(results, c.includeAny, c.within ?? results.length)) {
    problems.push(`none of ${c.includeAny.join(' / ')} in the first ${c.within ?? results.length}`);
  }
  if (c.first && !results[0]?.name.toLowerCase().includes(c.first.toLowerCase())) {
    problems.push(`first result is "${results[0]?.name ?? 'nothing'}", expected "${c.first}"`);
  }
  if (c.firstCategory && !results[0]?.categories.some((k) => k.slug === c.firstCategory)) {
    problems.push(`first result "${results[0]?.name ?? 'nothing'}" isn't in ${c.firstCategory}`);
  }
  for (const n of c.exclude ?? []) {
    const hit = results.find((r) => r.name.toLowerCase().includes(n.toLowerCase()));
    if (hit) problems.push(`"${hit.name}" shouldn't match`);
  }
  return problems;
}

/**
 * Right after a deploy, some requests still reach the previous version for a short while. On the
 * live site a failed check is tried again, up to four more times, 10 seconds apart, so only a
 * problem that stays counts. The waiting is shared: once it's used up, checks run once.
 */
let retriesLeft = 4;
async function settled<T>(base: string, run: () => Promise<T>, failed: (result: T) => boolean): Promise<T> {
  let result = await run();
  while (failed(result) && base === 'https://caresconnects.org' && retriesLeft > 0) {
    retriesLeft--;
    await new Promise((done) => setTimeout(done, 10_000));
    result = await run();
  }
  return result;
}

/**
 * Checks that only make sense on the live domain: one host (www redirects), robots.txt that lets
 * crawlers read /admin's noindex, and llms.txt. Returns the number that failed.
 */
async function siteChecks(base: string): Promise<number> {
  if (base !== 'https://caresconnects.org') return 0;
  const checks: [string, () => Promise<string | null>][] = [
    [
      'www redirects to the main domain',
      async () => {
        const r = await fetch('https://www.caresconnects.org/resources?page=2', {
          redirect: 'manual',
        });
        const to = r.headers.get('location');
        return r.status === 301 && to === 'https://caresconnects.org/resources?page=2'
          ? null
          : `HTTP ${r.status} -> ${to}`;
      },
    ],
    [
      'robots.txt blocks /api/ but not /admin',
      async () => {
        const t = await (await fetch(`${base}/robots.txt`)).text();
        if (!/^Disallow: \/api\/$/m.test(t)) return 'no Disallow: /api/';
        return /^Disallow: \/admin/m.test(t) ? 'still disallows /admin' : null;
      },
    ],
    [
      'llms.txt is served',
      async () => {
        const r = await fetch(`${base}/llms.txt`);
        return r.ok && (await r.text()).startsWith('# CARES Connects') ? null : `HTTP ${r.status}`;
      },
    ],
    [
      'the heading font a page preloads is served from this site',
      async () => {
        const path = /<link rel="preload" href="(\/fonts\/[^"]+)"/.exec(await (await fetch(`${base}/`)).text())?.[1];
        if (!path) return 'no font preload in the home page';
        const r = await fetch(`${base}${path}`);
        const type = r.headers.get('content-type') ?? '';
        const cache = r.headers.get('cache-control') ?? '';
        if (!r.ok || !type.includes('font')) return `HTTP ${r.status}, ${type}`;
        return cache.includes('immutable') ? null : `Cache-Control: ${cache}`;
      },
    ],
  ];
  let failed = 0;
  for (const [name, run] of checks) {
    const problem = await settled(base, () => run().catch((e: unknown) => String(e)), (p) => p !== null);
    if (problem) failed++;
    console.log(`${problem ? 'FAIL' : 'ok  '}  site: ${name}${problem ? `  (${problem})` : ''}`);
  }
  console.log(`site checks: ${checks.length - failed} of ${checks.length} passed\n`);
  return failed;
}

async function main(): Promise<void> {
  const base = (process.argv[2] ?? 'http://localhost:4311').replace(/\/$/, '');
  const siteFailed = await siteChecks(base);
  let failed = 0;
  for (const c of CASES) {
    const params = new URLSearchParams({ q: c.q });
    if (c.county) params.set('county', c.county);
    const { results, problems } = await settled(
      base,
      async () => {
        const res = await fetch(`${base}/api/resources?${params}`);
        const found = res.ok ? ((await res.json()) as Result[]) : [];
        return { results: found, problems: res.ok ? check(c, found) : [`HTTP ${res.status}`] };
      },
      (r) => r.problems.length > 0,
    );
    const label = `${c.q}${c.county ? ` [${c.county}]` : ''}`;
    if (problems.length) {
      failed++;
      console.log(`FAIL  ${label}  (${c.note})`);
      for (const p of problems) console.log(`      ${p}`);
    } else {
      console.log(`ok    ${label}  ${results.length} results`);
    }
  }
  console.log(`\n${CASES.length - failed} of ${CASES.length} passed`);
  if (failed || siteFailed) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
