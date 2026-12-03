/** The Needs and gaps dashboard data, shared by the server and the admin page. */

export interface NeedRow {
  county: string | null;
  need: string;
  needName: string;
  searches: number;
  visits: number;
  zeroResults: number;
  withAction: number;
  /** Verified, active listings serving this county in this category. */
  providers: number;
  coverage: 'not met' | 'thin' | 'met' | 'no data';
}

/** One search (grouped by its words and county): the specific-need view ("diapers in Placer"). */
export interface SearchRow {
  county: string | null;
  /** The most common way it was typed. */
  query: string;
  searches: number;
  visits: number;
  /** Typical number of listings that truly matched (median). */
  matched: number;
  withAction: number;
  coverage: 'not met' | 'thin' | 'met';
}

export interface NeedsReport {
  from: string;
  to: string;
  totals: { searches: number; visits: number; zeroResults: number; withAction: number };
  needs: NeedRow[];
  bySearch: SearchRow[];
  topZero: { query: string; county: string | null; count: number }[];
  recent: { day: string; query: string | null; county: string | null; needs: string[]; matchedCount: number; source: string }[];
}
