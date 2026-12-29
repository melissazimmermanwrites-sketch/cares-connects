import { parseSearch, phoneParts } from '../shared/search-query';
import { and, asc, eq, inArray, isNotNull, or, sql, type SQL } from 'drizzle-orm';
import { db } from './db/client';
import { categories, counties, resourceCategories, resourceCounties, resources, resourceTags, tags } from './db/schema';
import type { CategoryRef, CountyRef } from '../shared/api-types';

/** Query helpers shared by the JSON API and the exports. */

export async function categoriesFor(ids: number[]): Promise<Map<number, CategoryRef[]>> {
  const map = new Map<number, CategoryRef[]>();
  if (!ids.length) return map;
  const rows = await db
    .select({ resourceId: resourceCategories.resourceId, id: categories.id, slug: categories.slug, name: categories.name })
    .from(resourceCategories)
    .innerJoin(categories, eq(categories.id, resourceCategories.categoryId))
    .where(inArray(resourceCategories.resourceId, ids))
    .orderBy(asc(categories.sortOrder));
  for (const { resourceId, ...cat } of rows) map.set(resourceId, [...(map.get(resourceId) ?? []), cat]);
  return map;
}

export async function countiesFor(ids: number[]): Promise<Map<number, CountyRef[]>> {
  const map = new Map<number, CountyRef[]>();
  if (!ids.length) return map;
  const rows = await db
    .select({ resourceId: resourceCounties.resourceId, id: counties.id, slug: counties.slug, name: counties.name })
    .from(resourceCounties)
    .innerJoin(counties, eq(counties.id, resourceCounties.countyId))
    .where(inArray(resourceCounties.resourceId, ids))
    .orderBy(asc(counties.name));
  for (const { resourceId, ...county } of rows) map.set(resourceId, [...(map.get(resourceId) ?? []), county]);
  return map;
}

export async function tagsFor(ids: number[]): Promise<Map<number, string[]>> {
  const map = new Map<number, string[]>();
  if (!ids.length) return map;
  const rows = await db
    .select({ resourceId: resourceTags.resourceId, name: tags.name })
    .from(resourceTags)
    .innerJoin(tags, eq(tags.id, resourceTags.tagId))
    .where(inArray(resourceTags.resourceId, ids))
    .orderBy(asc(resourceTags.position), asc(tags.name));
  for (const { resourceId, name } of rows) map.set(resourceId, [...(map.get(resourceId) ?? []), name]);
  return map;
}

// Drizzle prints columns unqualified ("id") inside sql`` templates, which a correlated
// subquery would resolve against its own tables. Outer-row references must be spelled out.
const OUTER_RESOURCE_ID = sql.raw('"resources"."id"');
export const OUTER_CATEGORY_ID = sql.raw('"categories"."id"');

/**
 * Whether migration 0009 (the resources_fts search index) has been applied. Checked once per
 * Worker instance: a "yes" is kept, a "no" is checked again after a minute, so search switches
 * over by itself once the migration runs, and keeps working if it hasn't yet.
 */
let indexCheck: { ready: Promise<boolean>; checkedAt: number; found: boolean } | null = null;
export function hasSearchIndex(): Promise<boolean> {
  const now = Date.now();
  if (!indexCheck || (!indexCheck.found && now - indexCheck.checkedAt > 60_000)) {
    const check = { ready: Promise.resolve(false), checkedAt: now, found: false };
    check.ready = db
      .get<{ n: number }>(sql`select count(*) as n from sqlite_master where type = 'table' and name = 'resources_fts'`)
      .then((row) => (check.found = Number(row?.n ?? 0) > 0))
      .catch(() => false);
    indexCheck = check;
  }
  return indexCheck.ready;
}

/** For tests: forget the cached answer. */
export function resetSearchIndexCheck(): void {
  indexCheck = null;
}

/** The trigram index needs 3+ characters; shorter searches use the old scan. */
export const MIN_INDEXED_SEARCH = 3;

/** A search term as an FTS5 phrase: matches that exact run of characters anywhere, ignoring case. */
export function ftsPhrase(term: string): string {
  return `"${term.replace(/"/g, '""')}"`;
}

/**
 * Matches listings whose name, text fields, address or tags contain every term. Uses the
 * full-text index for terms of 3+ characters, which reads a handful of index rows instead of
 * every listing and every tag. Terms come from parseSearch() in shared/search-query.ts.
 */
export async function termsFilter(terms: string[]): Promise<SQL | undefined> {
  if (!terms.length) return undefined;
  const indexed = await hasSearchIndex();
  return and(...terms.map((t) => termFilter(t, indexed)));
}

/** Listings matching at least one term: the fallback when no listing matches them all. */
export async function anyTermFilter(terms: string[]): Promise<SQL | undefined> {
  if (!terms.length) return undefined;
  const indexed = await hasSearchIndex();
  return or(...terms.map((t) => termFilter(t, indexed)));
}

/**
 * How a search term may be written in a listing. Searches are normalized to one spelling
 * ("pg&e" → "pge", "shut off" → "shutoff"), but listing text is stored as written.
 */
export const TERM_SPELLINGS: Record<string, string[]> = {
  pge: ['pge', 'pg&e', 'pg & e', 'pg and e'],
  shutoff: ['shutoff', 'shut-off', 'shut off'],
  childcare: ['childcare', 'child care', 'child-care'],
  daycare: ['daycare', 'day care', 'day-care'],
};

function termFilter(term: string, indexed: boolean): SQL | undefined {
  const spellings = TERM_SPELLINGS[term] ?? [term];
  return or(
    ...spellings.map((t) =>
      [...t].length >= MIN_INDEXED_SEARCH && indexed
        ? sql`${resources.id} in (select rowid from resources_fts where resources_fts match ${ftsPhrase(t)})`
        : scanFilter(t),
    ),
  );
}

/** Listings whose phone field or text holds a phone number, however it's punctuated. */
export function phoneFilter(digits: string): SQL | undefined {
  const pattern = `%${phoneParts(digits).join('%')}%`;
  return or(
    sql`${resources.phone} like ${pattern}`,
    sql`${resources.services} like ${pattern}`,
    sql`${resources.notes} like ${pattern}`,
  );
}

/** Whether a text really holds the number: only punctuation and spaces between its parts. */
export function hasPhone(text: string, digits: string): boolean {
  return new RegExp(`(?<!\\d)${phoneParts(digits).join('[\\s().-]{0,3}')}(?!\\d)`).test(text);
}

/** Admin search: every word must match, places are ordinary words. */
export async function searchFilter(q: string): Promise<SQL | undefined> {
  return termsFilter(parseSearch(q, { places: false }).terms);
}

/** The original search: reads every listing (and its tags). Kept for short terms and as a fallback. */
export function scanFilter(term: string): SQL | undefined {
  const pattern = `%${term.replace(/[%_\\]/g, '\\$&')}%`;
  return or(
    sql`${resources.name} like ${pattern} escape '\\'`,
    sql`${resources.services} like ${pattern} escape '\\'`,
    sql`${resources.mission} like ${pattern} escape '\\'`,
    sql`${resources.address} like ${pattern} escape '\\'`,
    sql`${resources.notes} like ${pattern} escape '\\'`,
    sql`exists (select 1 from ${resourceTags} rt join ${tags} t on t.id = rt.tag_id
                where rt.resource_id = ${OUTER_RESOURCE_ID} and t.name like ${pattern} escape '\\')`,
  );
}

export function inCategory(categoryId: number): SQL {
  return sql`exists (select 1 from ${resourceCategories} rc
                     where rc.resource_id = ${OUTER_RESOURCE_ID} and rc.category_id = ${categoryId})`;
}

/** Listings in any of these categories (by slug). */
export function inAnyCategory(slugs: string[]): SQL {
  return sql`exists (select 1 from ${resourceCategories} rc join ${categories} c on c.id = rc.category_id
                     where rc.resource_id = ${OUTER_RESOURCE_ID} and c.slug in (${sql.join(
                       slugs.map((s) => sql`${s}`),
                       sql`, `,
                     )}))`;
}

/** Listings that serve a county: linked to it directly, or statewide. */
export function servesCounty(countyId: number): SQL {
  return sql`(${resources.statewide} = 1 or exists (select 1 from ${resourceCounties} rcy
                where rcy.resource_id = ${OUTER_RESOURCE_ID} and rcy.county_id = ${countyId}))`;
}

/** WHERE clause for the admin table's filters (search, county, status, category, duplicates, archived). */
export async function adminWhere(q: Record<string, unknown>): Promise<SQL | undefined> {
  const filters: (SQL | undefined)[] = [await searchFilter(String(q['q'] ?? ''))];

  const county = String(q['county'] ?? '');
  if (county === 'statewide') filters.push(eq(resources.statewide, true));
  else if (Number(county) > 0) filters.push(servesCounty(Number(county)));
  const status = String(q['status'] ?? '');
  if (status === 'verified' || status === 'needs_verification') filters.push(eq(resources.verificationStatus, status));
  const category = Number(q['category']);
  if (Number.isInteger(category) && category > 0) filters.push(inCategory(category));
  if (q['duplicates'] === 'true') filters.push(isNotNull(resources.duplicateGroup));
  const archived = String(q['archived'] ?? 'active');
  if (archived === 'active') filters.push(eq(resources.isActive, true));
  if (archived === 'archived') filters.push(eq(resources.isActive, false));

  return and(...filters);
}

/**
 * The active listing an archived duplicate was merged into, following up to five merges in a row
 * (A merged into B, later B into C). Undefined when the listing is active or wasn't merged.
 */
export async function mergedTarget(id: number): Promise<{ id: number; name: string } | undefined> {
  let current = id;
  for (let hop = 0; hop < 5; hop++) {
    const [row] = await db
      .select({ id: resources.id, name: resources.name, isActive: resources.isActive, mergedInto: resources.mergedInto })
      .from(resources)
      .where(eq(resources.id, current));
    if (!row) return undefined;
    if (row.isActive) return current === id ? undefined : { id: row.id, name: row.name };
    if (!row.mergedInto) return undefined;
    current = row.mergedInto;
  }
  return undefined;
}
