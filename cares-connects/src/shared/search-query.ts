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
    'please how what who do does or pay paying afford cover covering'
  ).split(' '),
);

/** Places outside our counties whose names contain one of ours ("west sacramento" is in Yolo). */
const NOT_OURS = ['west sacramento'];

export interface ParsedSearch {
  /** Word stems that must each appear at the start of a word somewhere in the listing. */
  terms: string[];
  /** County slug when the search names a place we serve. */
  county?: string;
}

export function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** "diapers" → "diaper", "pantries" → "pantr", "boxes" → "box": a prefix that matches both forms. */
export function stem(word: string): string {
  if (word.length > 5 && word.endsWith('ies')) return word.slice(0, -3);
  if (word.length > 4 && /(ss|x|ch|sh)es$/.test(word)) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us')) return word.slice(0, -1);
  return word;
}

export function parseSearch(input: string, options: { places?: boolean } = {}): ParsedSearch {
  let text = ` ${normalizeSearch(input)} `;
  let county: string | undefined;

  if (options.places !== false) {
    for (const outside of NOT_OURS) {
      if (text.includes(` ${outside} `)) return { terms: wordsOf(text) };
    }
    const all = Object.entries(PLACES)
      .flatMap(([slug, names]) => names.map((name) => ({ slug, name })))
      .sort((a, b) => b.name.length - a.name.length);
    for (const { slug, name } of all) {
      if (text.includes(` ${name} `)) {
        county ??= slug;
        text = text.replaceAll(` ${name} `, ' ');
      }
    }
  }
  return county ? { terms: wordsOf(text), county } : { terms: wordsOf(text) };
}

function wordsOf(text: string): string[] {
  const words = text.split(' ').filter((w) => w && !FILLER.has(w));
  return [...new Set(words.map(stem))];
}

/** True when every term starts a word somewhere in the text, so "rent" finds "rental" but not "parent". */
export function matchesAllTerms(text: string, terms: string[]): boolean {
  if (!terms.length) return true;
  const haystack = ` ${normalizeSearch(text)}`;
  return terms.every((t) => haystack.includes(` ${t}`));
}

/** How many terms start a word in the text. */
export function countTerms(text: string, terms: string[]): number {
  const haystack = ` ${normalizeSearch(text)}`;
  return terms.filter((t) => haystack.includes(` ${t}`)).length;
}
