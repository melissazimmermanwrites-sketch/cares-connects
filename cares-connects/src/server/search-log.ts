/**
 * Anonymous search records for the Needs and gaps dashboard.
 *
 * Off unless SEARCH_LOGGING=on is set on the server. Turn it on only after the privacy policy
 * describes it and search quality is signed off (see the CARES project note).
 *
 * What is saved: the words as typed (cleaned), the county, the needs matched, how many results
 * came back, and whether this visit already searched that need. No name, IP, cookie or ID.
 */
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { db } from './db/client';
import { categories, counties, resourceCategories, resourceCounties, resources, searchActions, searchEvents } from './db/schema';
import { parseSearch } from '../shared/search-query';
import type { NeedRow, NeedsReport, SearchRow } from '../shared/needs-report';

export type { NeedRow, NeedsReport, SearchRow };

export function searchLoggingOn(): boolean {
  return process.env['SEARCH_LOGGING'] === 'on';
}

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
/** 7+ digits, allowing spaces, dots, dashes and parentheses between them. */
const PHONE = /\+?\(?\d[\d\s().-]{5,}\d/g;
/** "123 Oak St", "4020 Sierra College Blvd": a house number followed by a street name and type. */
const STREET =
  /\b\d{1,6}\s+(?:[a-z0-9.'-]+\s+){0,4}(?:st|street|ave|avenue|blvd|boulevard|rd|road|dr|drive|ln|lane|way|ct|court|pl|place|cir|circle|pkwy|parkway|hwy|highway|ter|terrace|trl|trail)\b\.?/gi;

/** Removes contact details from typed text before it's saved. */
export function scrubQuery(text: string): string {
  return text
    .replace(EMAIL, '[email]')
    .replace(STREET, '[address]')
    .replace(PHONE, '[phone]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}

/** Today's date in California, YYYY-MM-DD. */
export function pacificDay(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(now);
}

export interface SearchLogInput {
  q: string | null;
  county: string | null;
  category: string | null;
  /** Category slugs of the top results, most common first (from the browser). */
  topCategories: string[];
  resultCount: number;
  /** Results that truly matched; closest-match fallbacks excluded. */
  matchedCount: number;
  /** Needs this visit already searched (kept in the browser tab, never stored). */
  priorNeeds: string[];
  source: 'search' | 'chat' | 'category';
}

export async function logSearch(input: SearchLogInput): Promise<{ id: number; needs: string[] } | null> {
  if (!searchLoggingOn()) return null;
  const known = new Set((await db.select({ slug: categories.slug }).from(categories)).map((c) => c.slug));
  const countySlugs = new Set((await db.select({ slug: counties.slug }).from(counties)).map((c) => c.slug));
  const parsed = input.q ? parseSearch(input.q) : { needs: [] as string[], county: undefined as string | undefined };
  const needs = [
    ...new Set([...(parsed.needs ?? []), ...(input.category ? [input.category] : []), ...input.topCategories]),
  ]
    .filter((slug) => known.has(slug))
    .slice(0, 3);
  const county = [input.county, parsed.county].find((c): c is string => !!c && countySlugs.has(c)) ?? null;
  const repeat = needs.length > 0 && input.priorNeeds.includes(needs[0]);
  const [row] = await db
    .insert(searchEvents)
    .values({
      day: pacificDay(),
      query: input.q ? scrubQuery(input.q) || null : null,
      county,
      needs,
      resultCount: Math.max(0, Math.min(10000, Math.trunc(input.resultCount))),
      matchedCount: Math.max(0, Math.min(input.resultCount, Math.trunc(input.matchedCount))),
      repeatInVisit: repeat,
      source: input.source,
    })
    .returning({ id: searchEvents.id });
  return { id: row.id, needs };
}

/** Records a call / website / directions / view on a result of a recent logged search. */
export async function logAction(eventId: number, action: 'call' | 'website' | 'directions' | 'view', resourceId: number | null): Promise<boolean> {
  if (!searchLoggingOn()) return false;
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const [event] = await db
    .select({ id: searchEvents.id })
    .from(searchEvents)
    .where(and(eq(searchEvents.id, eventId), gte(searchEvents.createdAt, twoHoursAgo)));
  if (!event) return false;
  await db.insert(searchActions).values({ eventId, action, resourceId });
  return true;
}

// ---------- Dashboard ----------

/**
 * A need is "thin" when it has only one or two providers and at least five visits per provider
 * in the period. Tunable: these are starting points, not findings.
 */
export const THIN_MAX_PROVIDERS = 2;
export const THIN_VISITS_PER_PROVIDER = 5;

/** A specific search is "thin" when it typically finds only one or two listings. */
export function searchCoverage(matched: number): SearchRow['coverage'] {
  if (matched === 0) return 'not met';
  if (matched <= THIN_MAX_PROVIDERS) return 'thin';
  return 'met';
}

export function coverageOf(visits: number, providers: number): NeedRow['coverage'] {
  if (visits === 0) return 'no data';
  if (providers === 0) return 'not met';
  if (providers <= THIN_MAX_PROVIDERS && visits / providers >= THIN_VISITS_PER_PROVIDER) return 'thin';
  return 'met';
}

export async function needsReport(days: number): Promise<NeedsReport> {
  const to = pacificDay();
  const from = pacificDay(new Date(Date.now() - (days - 1) * 24 * 60 * 60 * 1000));
  // Before migration 0010 runs on a database, there's nothing to report (not an error).
  const [table] = await db.all<{ n: number }>(sql`select count(*) as n from sqlite_master where type = 'table' and name = 'search_events'`);
  if (!Number(table?.n)) {
    return { from, to, totals: { searches: 0, visits: 0, zeroResults: 0, withAction: 0 }, needs: [], bySearch: [], topZero: [], recent: [] };
  }
  const events = await db
    .select()
    .from(searchEvents)
    .where(gte(searchEvents.day, from))
    .orderBy(desc(searchEvents.id));
  const ids = events.map((e) => e.id);
  const acted = new Set<number>();
  for (let i = 0; i < ids.length; i += 500) {
    const chunk = ids.slice(i, i + 500);
    const rows = await db
      .selectDistinct({ eventId: searchActions.eventId })
      .from(searchActions)
      .where(and(inArray(searchActions.eventId, chunk), sql`${searchActions.action} != 'view'`));
    for (const r of rows) acted.add(r.eventId);
  }

  // Providers per county and category: verified, active listings (statewide ones count everywhere).
  const providerRows = await db
    .select({ county: counties.slug, category: categories.slug, n: sql<number>`count(distinct ${resources.id})` })
    .from(resources)
    .innerJoin(resourceCategories, eq(resourceCategories.resourceId, resources.id))
    .innerJoin(categories, eq(categories.id, resourceCategories.categoryId))
    .innerJoin(resourceCounties, eq(resourceCounties.resourceId, resources.id))
    .innerJoin(counties, eq(counties.id, resourceCounties.countyId))
    .where(and(eq(resources.isActive, true), eq(resources.verificationStatus, 'verified')))
    .groupBy(counties.slug, categories.slug);
  const providers = new Map(providerRows.map((r) => [`${r.county}|${r.category}`, Number(r.n)]));
  const names = new Map((await db.select({ slug: categories.slug, name: categories.name }).from(categories)).map((c) => [c.slug, c.name]));

  const byNeed = new Map<string, NeedRow>();
  for (const e of events) {
    const need = e.needs[0];
    if (!need) continue;
    const key = `${e.county ?? ''}|${need}`;
    const row =
      byNeed.get(key) ??
      ({
        county: e.county,
        need,
        needName: names.get(need) ?? need,
        searches: 0,
        visits: 0,
        zeroResults: 0,
        withAction: 0,
        providers: e.county ? (providers.get(`${e.county}|${need}`) ?? 0) : 0,
        coverage: 'no data',
      } satisfies NeedRow);
    row.searches++;
    if (!e.repeatInVisit) row.visits++;
    if (e.matchedCount === 0) row.zeroResults++;
    if (acted.has(e.id)) row.withAction++;
    byNeed.set(key, row);
  }
  for (const row of byNeed.values()) row.coverage = row.county ? coverageOf(row.visits, row.providers) : 'no data';

  const groups = new Map<string, { county: string | null; forms: Map<string, number>; searches: number; visits: number; matched: number[]; withAction: number }>();
  for (const e of events) {
    if (!e.query) continue;
    const terms = [...parseSearch(e.query).terms].sort().join(' ');
    if (!terms) continue;
    const key = `${e.county ?? ''}|${terms}`;
    const g = groups.get(key) ?? { county: e.county, forms: new Map<string, number>(), searches: 0, visits: 0, matched: [] as number[], withAction: 0 };
    const form = e.query.toLowerCase();
    g.forms.set(form, (g.forms.get(form) ?? 0) + 1);
    g.searches++;
    if (!e.repeatInVisit) g.visits++;
    g.matched.push(e.matchedCount);
    if (acted.has(e.id)) g.withAction++;
    groups.set(key, g);
  }
  const bySearch: SearchRow[] = [...groups.values()]
    .map((g) => {
      const sorted = [...g.matched].sort((a, b) => a - b);
      const matched = sorted[Math.floor(sorted.length / 2)];
      const query = [...g.forms.entries()].sort((a, b) => b[1] - a[1])[0][0];
      return { county: g.county, query, searches: g.searches, visits: g.visits, matched, withAction: g.withAction, coverage: searchCoverage(matched) };
    })
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 200);

  const zero = new Map<string, { query: string; county: string | null; count: number }>();
  for (const e of events) {
    if (e.matchedCount !== 0 || !e.query) continue;
    const key = `${e.county ?? ''}|${e.query.toLowerCase()}`;
    const z = zero.get(key) ?? { query: e.query, county: e.county, count: 0 };
    z.count++;
    zero.set(key, z);
  }

  return {
    from,
    to,
    totals: {
      searches: events.length,
      visits: events.filter((e) => !e.repeatInVisit).length,
      zeroResults: events.filter((e) => e.matchedCount === 0).length,
      withAction: events.filter((e) => acted.has(e.id)).length,
    },
    needs: [...byNeed.values()].sort((a, b) => b.visits - a.visits),
    bySearch,
    topZero: [...zero.values()].sort((a, b) => b.count - a.count).slice(0, 50),
    recent: events.slice(0, 200).map((e) => ({
      day: e.day,
      query: e.query,
      county: e.county,
      needs: e.needs,
      matchedCount: e.matchedCount,
      source: e.source,
    })),
  };
}

export function needsCsv(report: NeedsReport): string {
  const esc = (v: string | number | null) => {
    const s = v === null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ['view', 'county', 'need_or_search', 'coverage', 'searches', 'visits', 'listings_matched', 'searches_with_no_match', 'searches_with_a_call_website_or_directions'];
  const lines = [
    header.join(','),
    ...report.bySearch.map((r) =>
      ['search', r.county ?? 'unknown', r.query, r.coverage, r.searches, r.visits, r.matched, '', r.withAction].map(esc).join(','),
    ),
    ...report.needs.map((r) =>
      ['category', r.county ?? 'unknown', r.needName, r.coverage, r.searches, r.visits, r.providers, r.zeroResults, r.withAction].map(esc).join(','),
    ),
  ];
  return `${lines.join('\n')}\n`;
}
