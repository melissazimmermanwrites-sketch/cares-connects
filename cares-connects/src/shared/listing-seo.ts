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

/**
 * "{Organization}: {main category} · CARES Connects". The category tells apart an organization's
 * separate programs (each its own listing) and matches searches like "food bank roseville".
 * Drops the site name first to stay within TITLE_MAX. When a long name names its program in
 * parentheses ("Placer County Health and Human Services (Adult System of Care)"), the program is
 * what tells two listings apart, so it is never cut: the title keeps the full name and drops the
 * category, or shortens only the organization part. Names without a program keep the category
 * and shorten the name.
 */
export function listingTitle(name: string, category?: string): string {
  const base = category ? `${name}: ${category}` : name;
  if (base.length + SUFFIX.length <= TITLE_MAX) return base + SUFFIX;
  if (base.length <= TITLE_MAX) return base;

  const parts = splitProgram(name);
  if (parts) {
    if (name.length <= TITLE_MAX) return name;
    const program = ` (${parts.program})`;
    const MIN_ORG = 12;
    if (category) {
      const room = TITLE_MAX - category.length - 2 - program.length;
      if (room >= MIN_ORG) return `${clip(parts.org, room)}${program}: ${category}`;
    }
    const room = TITLE_MAX - program.length;
    if (room >= MIN_ORG) return `${clip(parts.org, room)}${program}`;
    // A program name too long to fit beside the organization: lead with the program.
    const lead = `${parts.program}, ${parts.org}`;
    return category ? `${clip(lead, TITLE_MAX - category.length - 2)}: ${category}` : clip(lead, TITLE_MAX);
  }
  if (!category) return clip(name, TITLE_MAX);
  return `${clip(name, TITLE_MAX - category.length - 2)}: ${category}`;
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
