/** Search-result titles and structured addresses for listing pages. */

const SUFFIX = ' · CARES Connects';
/** Titles longer than this get cut off in search results. */
export const TITLE_MAX = 70;

/** Cuts text at a word boundary so it fits in max characters, adding an ellipsis when it cuts. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:(-]+$/, '')}…`;
}

/** Splits "Organization (Program)" into its two parts; null when the name has no trailing parenthetical. */
function splitProgram(name: string): { org: string; program: string } | null {
  const m = name.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
  return m ? { org: m[1], program: m[2] } : null;
}

export interface ListingArea {
  statewide: boolean;
  counties: { name: string }[];
}

/** "Placer County" or "Placer & Sacramento"; empty for statewide programs and anything wider. */
function placeLabel(area: ListingArea): string {
  if (area.statewide || !area.counties.length || area.counties.length > 2) return '';
  const names = area.counties.map((c) => c.name);
  return names.length === 1 ? `${names[0]} County` : names.join(' & ');
}

/** Category names that don't read as a service before "in Placer County". */
const NOT_A_SERVICE = new Set(['Latino', 'Tribal', 'Seasonal']);

/** "In-Home Supportive Services, IHSS" -> "In-Home Supportive Services (IHSS)". */
const bracketAcronym = (program: string) => program.replace(/^([^,]+), ([A-Z][A-Za-z-]*[A-Z])$/, '$1 ($2)');

/**
 * The page title in search results: who it is, what kind of help, and where (Melissa, Dec 27, 2026:
 * people search by program and place, and listing titles named no place).
 *   "WEAVE: Domestic Violence in Sacramento County"
 *   "In-Home Supportive Services (IHSS) in Placer County", for a county department's program: the
 *   program is what people search for, and the place says which county runs it.
 * The place is left out when the name already says it, and for statewide programs. When everything
 * doesn't fit, the category goes before the place does, and an organization is shortened before its
 * program, because the program is what tells two listings of one organization apart.
 */
export function listingTitle(name: string, category?: string, area: ListingArea = { statewide: false, counties: [] }): string {
  const withSite = (t: string) => (t.length + SUFFIX.length <= TITLE_MAX ? t + SUFFIX : t);
  const place = placeLabel(area);
  const parts = splitProgram(name);

  if (parts && area.counties.length === 1 && !area.statewide) {
    const county = `${area.counties[0].name} County`;
    const department = new RegExp(`^${county} (?:Health and Human Services|Department of|Behavioral Health|Public Health)`);
    // A bare acronym ("BHS-SAC") means nothing without its department.
    if (department.test(parts.org) && /\s/.test(parts.program) && !parts.program.includes(area.counties[0].name)) {
      const where = ` in ${county}`;
      return withSite(clipName(bracketAcronym(parts.program), TITLE_MAX - where.length) + where);
    }
  }

  const named = area.counties.length > 0 && area.counties.every((c) => name.includes(c.name));
  const where = place && !named ? ` in ${place}` : '';
  const service = category && !(where && NOT_A_SERVICE.has(category)) ? `: ${category}` : '';
  // Everything, then without the category, then the name alone: a whole name beats a cut one.
  for (const t of [name + service + where, name + where, name]) if (t.length <= TITLE_MAX) return withSite(t);

  // Too long even alone. "(formerly ...)" and the like describe the organization; they don't name a program.
  if (parts && (DESCRIPTOR.test(parts.program) || /^[a-z]/.test(parts.program))) return listingTitle(parts.org, category, area);
  const tails = [where, service, ''].filter((t, n, all) => all.indexOf(t) === n);
  if (parts) {
    const program = ` (${parts.program})`;
    const MIN_ORG = 24;
    for (const tail of tails) {
      const room = TITLE_MAX - tail.length - program.length;
      if (room >= MIN_ORG) return `${clipName(parts.org, room)}${program}${tail}`;
    }
    // Both long: a short organization keeps its name in front of a shortened program...
    const programRoom = TITLE_MAX - parts.org.length - 3;
    if (programRoom >= 30) return `${parts.org} (${clipName(parts.program, programRoom)})`;
    // ...otherwise lead with the program.
    const tail = tails[0];
    const lead = `${parts.program}, ${parts.org}`;
    return `${clipName(lead, TITLE_MAX - tail.length)}${tail}`;
  }
  return `${clipName(name, TITLE_MAX - tails[0].length)}${tails[0]}`;
}

const DESCRIPTOR = /^(?:formerly|former|administered by|answered locally|hosted by|a program of|with|incl\.?|including|nonprofit)\b/i;

/** clip() that doesn't leave a joining word or symbol before the ellipsis ("Housing &…"). */
const clipName = (text: string, max: number) => clip(text, max).replace(/(?:[\s,;:/+&-]+(?:and|of|the|for|in|with|a)?)+\u2026$/i, '\u2026');

/** Longest description search results show. */
export const DESCRIPTION_MAX = 158;

/** What it is, where, and the phone number, so the answer shows in search results. */
export function listingDescription(r: ListingArea & { name: string; services: string | null; mission: string | null; phone: string | null }): string {
  const place = r.statewide ? 'all of California' : r.counties.length > 2 ? '' : placeLabel(r).replace(/^(\w+) & (\w+)$/, '$1 and $2 counties');
  const phone = /^(?:1-)?\(?\d{3}\)?[ -]\d{3}-\d{4}|^(?:211|311|511|711|988)\b/.exec(r.phone ?? '')?.[0];
  const tail = [place && `Serves ${place}.`, phone && `Call ${phone}.`].filter(Boolean).join(' ');
  const about = (r.services ?? r.mission ?? `${r.name}, listed in the CARES Connects directory.`).replace(/\s+/g, ' ').trim();
  const room = DESCRIPTION_MAX - (tail ? tail.length + 1 : 0);
  // Whole sentences when they fill the space reasonably well; otherwise cut at a word.
  const fits = about.length <= room ? about : about.slice(0, room + 1).match(/^.*[.!?](?= )/)?.[0];
  const lead = fits && (fits === about || fits.length >= 60) ? fits : clip(about, room);
  return [/[.!?\u2026]$/.test(lead) ? lead : `${lead}.`, tail].filter(Boolean).join(' ');
}

export interface PostalAddress {
  '@type': 'PostalAddress';
  streetAddress: string;
  addressLocality: string;
  addressRegion: 'CA';
  postalCode?: string;
  addressCountry: 'US';
}

/**
 * Turns "1351 North C Street, Sacramento, CA 95811" into a schema.org PostalAddress. Returns the
 * text unchanged when it isn't in that shape (a P.O. box line, "Call for address", etc.).
 */
export function postalAddress(
  address: string | null | undefined,
): PostalAddress | string | undefined {
  if (!address) return undefined;
  const m = /^(.+?),\s*([A-Za-z .'-]+?),?\s+(?:CA|California)\.?\s*(\d{5}(?:-\d{4})?)?\s*$/.exec(
    address.trim(),
  );
  if (!m || /^p\.?\s*o\.?\s*box/i.test(m[1])) return address;
  return {
    '@type': 'PostalAddress',
    streetAddress: m[1].trim(),
    addressLocality: m[2].trim(),
    addressRegion: 'CA',
    ...(m[3] ? { postalCode: m[3] } : {}),
    addressCountry: 'US',
  };
}
