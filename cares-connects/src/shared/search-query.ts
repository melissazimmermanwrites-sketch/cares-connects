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
  autistic: 'autism',
  clothes: 'clothing',
};

/** Swaps the words in QUERY_WORDS. */
function translateQuery(normalized: string): string {
  return normalized
    .split(' ')
    .map((w) => QUERY_WORDS[w] ?? w)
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
      .toLowerCase()
      .replace(/[’']/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim(),
  );
}

/**
 * One spelling for words people type several ways, applied to searches and listings alike:
 * "PG&E", "PG and E" and "pge" all become "pge"; "shut-off" and "shut off" become "shutoff".
 */
function canonical(normalized: string): string {
  return normalized.replace(/\bpg (?:and |n )?e\b/g, 'pge').replace(/\bshut off\b/g, 'shutoff');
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
  }
  return result;
}

function wordsOf(text: string): string[] {
  const words = text.split(' ').filter((w) => w && !FILLER.has(w));
  return [...new Set(words.map(stem))];
}

function looseOf(text: string): string[] {
  const words = text.split(' ').filter((w) => w && !FILLER.has(w));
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
