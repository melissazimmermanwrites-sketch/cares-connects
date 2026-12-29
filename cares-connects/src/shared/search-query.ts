import CHAT_PHRASES from '../../public/brain/phrases.json';
import { crisisKind, type CrisisKind } from './crisis';

/**
 * Turns what someone types ("diapers in roseville") into what the search needs: the words to
 * match ("diaper") and, when they name a place we serve, the county ("placer").
 * Shared by the API and its tests; no database access here.
 */

/** Towns and places in each county, lowercase. Longer names are matched first. */
const PLACES: Record<string, string[]> = {
  placer: [
    'placer county',
    'placer',
    'roseville',
    'rocklin',
    'lincoln',
    'auburn',
    'loomis',
    'colfax',
    'granite bay',
    'newcastle',
    'penryn',
    'foresthill',
    'meadow vista',
    'sheridan',
    'applegate',
    'north auburn',
    'kings beach',
    'tahoe city',
  ],
  sacramento: [
    'sacramento county',
    'sacramento',
    'sac',
    'elk grove',
    'citrus heights',
    'folsom',
    'rancho cordova',
    'galt',
    'isleton',
    'carmichael',
    'fair oaks',
    'orangevale',
    'antelope',
    'north highlands',
    'arden arcade',
    'rio linda',
    'elverta',
    'gold river',
    'rancho murieta',
    'wilton',
    'mather',
    'mcclellan park',
    'south sacramento',
    'north sacramento',
    'natomas',
  ],
};

/**
 * Words that say nothing about the kind of help. "rent help" should find every listing about
 * rent, including ones that never use the word "help".
 */
const FILLER = new Set(
  (
    'a an and the of to for in on at by with near me my i im we us our need needs needed want looking ' +
    'find where can get getting is are any some there here around nearby close local free help helping ' +
    'assistance assist services service program programs support resources resource county ca california ' +
    'please how what who do does or pay paying afford cover covering am was be been have has had it its this that ' +
    // Urgency and pronouns: "need help asap paying my bills", "a therapist for him".
    'asap urgent urgently immediately quickly soon now today tonight he him his she her hers they them their you your ' +
    'somewhere someone something ' +
    // Spanish filler: "necesito ayuda con la renta".
    'tengo soy estoy hay puedo como pagar ayudar informacion para ' +
    'ayuda necesito necesita quiero busco buscando con la el los las de del para mi mis gratis gratuito gratuita por favor en un una y o cerca donde'
  ).split(' '),
);

/**
 * Words a search may use for what listings call something else, applied to searches only:
 * Spanish words for common needs, and everyday forms listings rarely use ("autistic" →
 * "autism"). Listings in English then match. Matched whole words, after normalizing.
 */
const QUERY_WORDS: Record<string, string> = {
  comida: 'food',
  alimentos: 'food',
  despensa: 'pantry',
  renta: 'rent',
  alquiler: 'rent',
  vivienda: 'housing',
  refugio: 'shelter',
  albergue: 'shelter',
  trabajo: 'job',
  empleo: 'job',
  clinica: 'clinic',
  medico: 'doctor',
  dentista: 'dentist',
  abogado: 'legal',
  inmigracion: 'immigration',
  inmigrante: 'immigrant',
  ropa: 'clothing',
  panales: 'diapers',
  luz: 'electric',
  electricidad: 'electric',
  violencia: 'violence',
  domestica: 'domestic',
  salud: 'health',
  consejeria: 'counseling',
  terapia: 'therapy',
  desalojo: 'eviction',
  impuestos: 'tax',
  transporte: 'transportation',
  ancianos: 'seniors',
  discapacidad: 'disability',
  veteranos: 'veterans',
  adiccion: 'addiction',
  drogas: 'drugs',
  muebles: 'furniture',
  embarazada: 'pregnant',
  clases: 'classes',
  ingles: 'english',
  guarderia: 'childcare',
  autistic: 'autism',
  clothes: 'clothing',
  section8: 'section 8',
  snap: 'calfresh',
};

/** Whole phrases a search uses for what listings call something else. Searches only. */
const QUERY_PHRASES: [RegExp, string][] = [
  [/\bfood stamps?\b/g, 'calfresh'],
  [/\bestampillas(?: de comida)?\b/g, 'calfresh'],
  [/\bviolencia (?:domestica|familiar)\b/g, 'domestic violence'],
  [/\bcash (?:assistance|help|benefits)\b/g, 'cash aid'],
  [/\bcuidado (?:de|para) (?:mis )?(?:ninos|hijos|bebes)\b/g, 'childcare'],
];

/** "Daycare" means child care unless the search is about an adult. */
const ADULT_WORDS =
  /\b(?:adults?|seniors?|elder|elderly|dementia|alzheimers|mom|mother|dad|father|parents?|grandma|grandmother|grandpa|grandfather|husband|wife)\b/;

/**
 * Who the help is for ("dementia care for my mom"). Listings rarely say "mom", and the ones that
 * do are about something else, so these words are dropped when the search has any others.
 */
const FAMILY =
  /\b(my|our|mi|mis) (?:mom|mother|dad|father|parents?|grandma|grandmother|grandpa|grandfather|husband|wife|boyfriend|girlfriend|partner|ex|friend|neighbor|brother|sister|uncle|aunt|son|daughter|toddler|mama|papa|madre|padre|esposo|esposa|abuela|abuelo|hijo|hija|hijos)\b/g;

/** Swaps the phrases in QUERY_PHRASES and the words in QUERY_WORDS. */
function translateQuery(normalized: string): string {
  let text = normalized;
  for (const [phrase, to] of QUERY_PHRASES) text = text.replace(phrase, to);
  if (!ADULT_WORDS.test(text)) text = text.replace(/\bdaycare\b/g, 'childcare');
  return text
    .split(' ')
    .map((w) => (Object.hasOwn(QUERY_WORDS, w) ? QUERY_WORDS[w] : w))
    .join(' ');
}

/**
 * Search-only everyday phrases, added to the chat's list: how people describe a situation
 * in the search box ("sleeping in my car", "get paid to take care of my mom").
 */
const SEARCH_PHRASES: Record<string, string> = {
  'sleeping in my car': 'shelter-and-housing',
  'living in my car': 'shelter-and-housing',
  'sleep in my car': 'shelter-and-housing',
  'safe to sleep': 'shelter-and-housing',
  'take care of my mom': 'in-home-help',
  'take care of my dad': 'in-home-help',
  'take care of my mother': 'in-home-help',
  'take care of my father': 'in-home-help',
  'take care of my parent': 'in-home-help',
  'take care of my parents': 'in-home-help',
  'caring for my mom': 'in-home-help',
  'caring for my dad': 'in-home-help',
  'paid to take care': 'in-home-help',
  'paid to care': 'in-home-help',
  'paid caregiver': 'in-home-help',
  // "Rehab" alone nearly always means drugs or alcohol; listings say "treatment" and "recovery".
  rehab: 'substance-abuse-and-recovery',
  'drinks too much': 'substance-abuse-and-recovery',
  'drinking problem': 'substance-abuse-and-recovery',
  'domestic violence': 'domestic-violence-ipv',
};

/** Places outside our counties whose names contain one of ours ("west sacramento" is in Yolo). */
const NOT_OURS = ['west sacramento'];

/** Place names that mean a whole county, not a town. */
const COUNTY_WIDE = new Set(['placer county', 'placer', 'sacramento county', 'sac']);

export interface ParsedSearch {
  /** Word stems that must each appear somewhere in the listing, with an ordinary word ending. */
  terms: string[];
  /** Stems cut from a longer word ("hous" from "housing"), which may also end in "e" ("house"). */
  loose?: string[];
  /** County slug when the search names a place we serve. */
  county?: string;
  /** Towns named in the search ("loomis"); listings there rank first. County names aren't towns. */
  towns?: string[];
  /** Categories the wording points to ("i am hungry" → food), from the chat's phrase list. */
  needs?: string[];
  /** Crisis wording: crisis lines go first. */
  crisis?: CrisisKind;
  /**
   * The same search with run-together words split ("shut offnotice" → "shut off notice"),
   * tried only when the words as typed match nothing, so "childcare" still finds "childcare".
   */
  split?: { terms: string[]; loose?: string[] };
  /**
   * The same search with likely misspellings corrected ("homless shelter rosevile"), tried only
   * when the words as typed match nothing, so an unusual name is never "corrected" away.
   */
  fixed?: ParsedSearch;
  /** On `fixed` only: the corrected search, normalized. */
  text?: string;
  /**
   * The search describes a situation ("i am hungry", "nowhere to sleep") rather than naming a
   * thing ("dentist"). Category listings count as real matches only for these.
   */
  situation?: boolean;
}

/** The chat's everyday phrases, normalized the same way as searches, longest first. */
const PHRASES: [string, string][] = Object.entries({ ...(CHAT_PHRASES as Record<string, string>), ...SEARCH_PHRASES })
  .map(([phrase, need]): [string, string] => [normalizeSearch(phrase), need])
  .filter(([phrase]) => phrase.length > 0)
  .sort((a, b) => b[0].length - a[0].length);

/**
 * Utility names and words that mean bill help (Financial Aid), however they're typed: "pg&e",
 * "pge", "smud", "shut off notice". normalizeSearch() already turns "pg&e" into "pge" and
 * "shut off" into "shutoff".
 */
const UTILITY_WORDS = new Set(
  'pge smud shutoff disconnect disconnection disconnected utility utilities electric electricity energy liheap heap reach energyhelp'.split(' '),
);
/** With a utility word, these mean someone is struggling with a bill, not just naming a company. */
const BILL_TROUBLE = new Set('bill bills pay paying paid behind overdue late shutoff notice disconnect disconnected cant afford help asap'.split(' '));

/** Categories implied by the wording, including crisis wording the phrase list doesn't cover. */
export function needsFor(text: string): { needs: string[]; crisis?: CrisisKind; situation?: boolean } {
  const normalized = normalizeSearch(text);
  const padded = ` ${normalized} `;
  const translated = ` ${translateQuery(normalized)} `;
  const split = ` ${canonical(splitRunOns(translated.trim()))} `;
  const needs = new Set<string>();
  let situation = false;
  const words = split.trim().split(' ');
  if (words.some((w) => UTILITY_WORDS.has(w))) {
    needs.add('financial-aid');
    if (words.some((w) => BILL_TROUBLE.has(w))) situation = true;
  }
  for (const [phrase, need] of PHRASES) {
    if (padded.includes(` ${phrase} `) || translated.includes(` ${phrase} `) || split.includes(` ${phrase} `)) {
      needs.add(need);
      // A matched phrase of several words that aren't all words of a thing ("i am hungry",
      // "nowhere to sleep") describes a situation; "food bank" or "dentist" names a thing.
      if (phrase.split(' ').filter((w) => FILLER.has(w) || SITUATION_WORDS.has(w)).length > 0) situation = true;
    }
  }
  const crisis = crisisKind(text) ?? undefined;
  if (crisis === 'self-harm') needs.add('suicide-prevention').add('crisis-help-lines');
  if (crisis === 'violence') needs.add('domestic-violence-ipv').add('crisis-help-lines');
  if (crisis) situation = true;
  const result: { needs: string[]; crisis?: CrisisKind; situation?: boolean } = { needs: [...needs] };
  if (crisis) result.crisis = crisis;
  if (situation) result.situation = true;
  return result;
}

/** Words that describe a person's situation rather than a service ("hungry", "evicted", "nowhere"). */
const SITUATION_WORDS = new Set(
  'hungry starving nowhere homeless evicted evicting eviction kicked lost cant afford scared afraid struggling sleeping sleep broke alone'.split(' '),
);

export function normalizeSearch(text: string): string {
  return canonical(
    text
      // "pañales" and "clínica" keep their letters instead of breaking at the accent.
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[’']/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim(),
  );
}

/**
 * One spelling for words people type several ways, applied to searches and listings alike:
 * "PG&E", "PG and E" and "pge" all become "pge"; "shut-off" and "shut off" become "shutoff";
 * "child care" and "day care" become one word. TERM_SPELLINGS in queries.ts lists the written
 * forms for the database filter: keep the two in step.
 */
function canonical(normalized: string): string {
  return normalized
    .replace(/\bpg (?:and |n )?e\b/g, 'pge')
    .replace(/\bshut off\b/g, 'shutoff')
    .replace(/\bchild care\b/g, 'childcare')
    .replace(/\bday care\b/g, 'daycare');
}

/** Words that may be found run together in a search ("offnotice", "foodbank", "carseat"). */
let RUN_ON_VOCAB: Set<string> | undefined;
function runOnVocab(): Set<string> {
  if (!RUN_ON_VOCAB) {
    const words = [
      ...PHRASES.flatMap(([phrase]) => phrase.split(' ')),
      ...Object.values(NEED_SIGNALS).flatMap((list) => list.flatMap((p) => normalizeSearch(p).split(' '))),
      ...'off notice bill bills shut electric gas water power energy light rent food bank pantry meal meals wheels shelter house housing home care senior seniors legal aid job jobs dental clinic car seat baby child health mental'.split(' '),
    ];
    // Short filler ("the", "for") never counts as a part, so "therapist" is never "the rapist".
    RUN_ON_VOCAB = new Set(words.filter((w) => w.length >= 3 && (!FILLER.has(w) || w.length >= 4)));
  }
  return RUN_ON_VOCAB;
}

/** Splits a word into 2 or 3 known words, or returns undefined. */
function splitWord(word: string, parts = 3): string[] | undefined {
  const vocab = runOnVocab();
  if (parts < 2 || word.length < 6) return undefined;
  for (let i = word.length - 3; i >= 3; i--) {
    const head = word.slice(0, i);
    const tail = word.slice(i);
    if (!vocab.has(head)) continue;
    if (vocab.has(tail)) return [head, tail];
    const rest = splitWord(tail, parts - 1);
    if (rest) return [head, ...rest];
  }
  return undefined;
}

/** "shut offnotice" → "shut off notice". Words already known are left alone. */
export function splitRunOns(normalized: string): string {
  const vocab = runOnVocab();
  return normalized
    .split(' ')
    .map((w) => (vocab.has(w) || /\d/.test(w) ? w : (splitWord(w)?.join(' ') ?? w)))
    .join(' ');
}

/**
 * Correctly spelled words the correction leaves alone or corrects to, besides the phrase list:
 * common needs, and ordinary words that sit one letter from a different need.
 */
const SPELLING_WORDS =
  'voucher vouchers hotel motel shelter homeless apartment apartments eviction counseling counselor therapist therapy psychiatrist ' +
  'depression anxiety alzheimers dementia assisted living disability disabled immigration lawyer attorney dentist dental doctor ' +
  'medicine prescription pharmacy insurance hospital pregnant pregnancy childcare daycare groceries furniture clothing diapers formula ' +
  'electricity utilities unemployment employment probation expungement expunge transportation wheelchair caregiver veteran veterans ' +
  'domestic violence restraining custody divorce guardianship funeral burial hearing heating mattress glasses couches church pastor';

let SPELLING: Set<string> | undefined;
function spellingVocab(): Set<string> {
  SPELLING ??= new Set([
    ...runOnVocab(),
    ...SPELLING_WORDS.split(' '),
    ...Object.keys(QUERY_WORDS),
    ...Object.values(PLACES).flatMap((names) => names.flatMap((n) => n.split(' '))),
  ]);
  return SPELLING;
}

/** Letters added, dropped, changed or swapped with a neighbor to turn one word into the other. */
export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/**
 * Corrects likely misspellings: "homless" → "homeless", "alzhiemers" → "alzheimers". Only words of
 * 6+ letters, one letter off (two from 9 letters), with the same first letter. A word that is a
 * known word plus an ordinary ending is left alone.
 */
export function fixSpelling(normalized: string): string {
  const vocab = spellingVocab();
  return normalized
    .split(' ')
    .map((w) => {
      if (w.length < 6 || /\d/.test(w) || FILLER.has(w) || vocab.has(w) || vocab.has(stem(w))) return w;
      let best = w;
      let bestDistance = w.length >= 9 ? 3 : 2;
      for (const v of vocab) {
        if (v.length < 5 || v[0] !== w[0] || Math.abs(v.length - w.length) >= bestDistance) continue;
        const n = editDistance(w, v);
        if (n < bestDistance) [best, bestDistance] = [v, n];
      }
      return best;
    })
    .join(' ');
}

/**
 * The digits of a phone number when that's all the search is ("(916) 555-0100"), without the
 * leading 1. People look up a number they were given or that called them.
 */
export function phoneSearch(input: string): string | undefined {
  if (!/^[\s\d().+-]+$/.test(input)) return undefined;
  const digits = input.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('1')) return digits.slice(1);
  return digits.length === 10 || digits.length === 7 ? digits : undefined;
}

/** "9165550100" → ["916", "555", "0100"]. */
export function phoneParts(digits: string): string[] {
  return digits.length === 10 ? [digits.slice(0, 3), digits.slice(3, 6), digits.slice(6)] : [digits.slice(0, 3), digits.slice(3)];
}

/** "diapers" → "diaper", "pantries" → "pantr", "evicted" → "evict": a prefix that matches the forms of a word. */
export function stem(word: string): string {
  // "evicted" → "evict" (finds "eviction"), "sleeping" → "sleep", "housing" → "hous".
  if (word.length > 5 && word.endsWith('ed') && !word.endsWith('eed')) return word.slice(0, -2);
  if (word.length > 6 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 5 && word.endsWith('ies')) return word.slice(0, -3);
  if (word.length > 4 && /(ss|x|ch|sh)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us')) return word.slice(0, -1);
  return word;
}

export function parseSearch(input: string, options: { places?: boolean } = {}): ParsedSearch {
  let text = ` ${options.places === false ? normalizeSearch(input) : translateQuery(normalizeSearch(input))} `;
  let county: string | undefined;
  const towns: string[] = [];

  if (options.places !== false) {
    for (const outside of NOT_OURS) {
      if (text.includes(` ${outside} `)) return { terms: wordsOf(text), ...needsFor(input) };
    }
    const all = Object.entries(PLACES)
      .flatMap(([slug, names]) => names.map((name) => ({ slug, name })))
      .sort((a, b) => b.name.length - a.name.length);
    for (const { slug, name } of all) {
      if (text.includes(` ${name} `)) {
        county ??= slug;
        if (!COUNTY_WIDE.has(name)) towns.push(name);
        text = text.replaceAll(` ${name} `, ' ');
      }
    }
  }
  const result: ParsedSearch = { terms: wordsOf(text) };
  const loose = looseOf(text);
  if (loose.length) result.loose = loose;
  const splitText = ` ${canonical(splitRunOns(text.trim()))} `;
  if (splitText !== text) {
    const splitLoose = looseOf(splitText);
    result.split = { terms: wordsOf(splitText), ...(splitLoose.length ? { loose: splitLoose } : {}) };
  }
  if (county) result.county = county;
  if (towns.length) result.towns = towns;
  if (options.places !== false) {
    const { needs, crisis, situation } = needsFor(input);
    if (needs.length) result.needs = needs;
    if (crisis) result.crisis = crisis;
    if (situation) result.situation = true;
    // Crisis wording already leads somewhere useful, so it's never second-guessed.
    if (!crisis) {
      const typed = normalizeSearch(input);
      const fixed = fixSpelling(typed);
      if (fixed !== typed) result.fixed = { ...parseSearch(fixed), text: fixed };
    }
  }
  return result;
}

/** The words that count: no filler, and no "my mom" when there's anything else to go on. */
function keyWords(text: string): string[] {
  const words = (t: string) => t.split(' ').filter((w) => w && !FILLER.has(w));
  const without = words(text.replace(FAMILY, '$1'));
  return without.length ? without : words(text);
}

function wordsOf(text: string): string[] {
  const words = keyWords(text);
  return [...new Set(words.map(stem))];
}

function looseOf(text: string): string[] {
  const words = keyWords(text);
  return [...new Set(words.filter((w) => stem(w) !== w).map(stem))];
}

/**
 * Endings a matched word may add to a search stem: "diaper" → "diapers", "rent" → "rental",
 * "evict" → "eviction", "pantr" → "pantry". Not any letters at all, so "car" doesn't match "care".
 */
const ENDINGS = new Set(['', 's', 'es', 'ed', 'ing', 'ings', 'er', 'ers', 'al', 'als', 'ion', 'ions', 'ation', 'ations', 'y', 'ies', 'ly', 'ment', 'ments', 'ful']);
const LOOSE_ENDINGS = new Set([...ENDINGS, 'e']);

/** The words of a text, normalized, for matching. */
function wordList(text: string): string[] {
  return normalizeSearch(text).split(' ').filter(Boolean);
}

function termMatches(words: string[], term: string, loose: ReadonlySet<string>): boolean {
  const endings = loose.has(term) ? LOOSE_ENDINGS : ENDINGS;
  return words.some((w) => w.startsWith(term) && endings.has(w.slice(term.length)));
}

/** True when every term matches a word in the text: "rent" finds "rental" but not "parent" or "current". */
export function matchesAllTerms(text: string, terms: string[], loose: readonly string[] = []): boolean {
  if (!terms.length) return true;
  const words = wordList(text);
  const looseSet = new Set(loose);
  return terms.every((t) => termMatches(words, t, looseSet));
}

/** How many terms match a word in the text. */
export function countTerms(text: string, terms: string[], loose: readonly string[] = []): number {
  const words = wordList(text);
  const looseSet = new Set(loose);
  return terms.filter((t) => termMatches(words, t, looseSet)).length;
}

/**
 * Words that mark a listing as the core service for a need, used to order results when a
 * search is matched by its wording rather than by exact words ("nowhere to sleep" should show
 * emergency shelters before home-repair programs).
 */
export const NEED_SIGNALS: Record<string, string[]> = {
  'shelter-and-housing': ['emergency shelter', 'shelter', 'beds', 'safe house', 'interim housing'],
  food: ['food pantry', 'pantry', 'meal', 'meals', 'food bank', 'groceries'],
  'domestic-violence-ipv': ['domestic violence', 'safehouse', 'safe house', 'abuse', 'survivors'],
  'suicide-prevention': ['suicide', '988', 'crisis'],
  'substance-abuse-and-recovery': ['detox', 'treatment', 'recovery'],
  legal: ['free legal', 'legal aid', 'legal help'],
  'financial-aid': ['rent', 'utility', 'bill', 'bills', 'pge', 'smud', 'energy bills', 'utility assistance', 'shutoff', 'heap', 'energyhelp'],
  'mental-health': ['counseling', 'therapy', 'mental health'],
  clothing: ['clothing', 'clothes', 'attire', 'clothing closet'],
  'in-home-help': ['ihss', 'in home supportive', 'caregiver', 'caregivers', 'in home care'],
};

/** How many of the needs' signal phrases appear in the text (each phrase counted once, capped at 3). */
export function signalScore(text: string, needs: string[]): number {
  const padded = ` ${normalizeSearch(text)} `;
  const phrases = new Set(needs.flatMap((n) => NEED_SIGNALS[n] ?? []));
  let n = 0;
  for (const p of phrases) if (padded.includes(` ${normalizeSearch(p)} `)) n++;
  return Math.min(n, 3);
}
