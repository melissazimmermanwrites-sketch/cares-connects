/**
 * County hub pages, e.g. /ca-placer-county. The address starts with the state so CARES can add other
 * states later (/or-deschutes-county) without renaming anything.
 */
export interface CountyHub {
  /** The county's slug in the database (counties.slug). */
  slug: string;
  name: string;
  /** Page address. */
  path: string;
  /** Every incorporated city, most-searched first: the first three go in the page title. */
  cities: string[];
  /** The other hub, linked at the bottom of the page. */
  other: string;
}

export const COUNTY_HUBS: CountyHub[] = [
  {
    slug: 'placer',
    name: 'Placer',
    path: '/ca-placer-county',
    cities: ['Roseville', 'Rocklin', 'Lincoln', 'Auburn', 'Loomis', 'Colfax'],
    other: 'sacramento',
  },
  {
    slug: 'sacramento',
    name: 'Sacramento',
    path: '/ca-sacramento-county',
    cities: ['Sacramento', 'Elk Grove', 'Citrus Heights', 'Folsom', 'Rancho Cordova', 'Galt', 'Isleton'],
    other: 'placer',
  },
];

export function countyHub(slug: string): CountyHub | undefined {
  return COUNTY_HUBS.find((h) => h.slug === slug);
}

/** "ca-placer-county" → the Placer hub; anything else → undefined. */
export function hubFromSegment(segment: string): CountyHub | undefined {
  const match = /^ca-([a-z0-9-]+)-county$/.exec(segment);
  return match ? countyHub(match[1]) : undefined;
}
