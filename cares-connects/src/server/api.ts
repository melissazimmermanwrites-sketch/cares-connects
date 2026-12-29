import express, { type NextFunction, type Request, type Response, Router } from 'express';
import { and, asc, count, desc, eq, inArray, like, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { db } from './db/client';
import {
  admins,
  categories,
  counties,
  discoveries,
  resourceCategories,
  resourceCounties,
  resources,
  resourceTags,
  tags,
  type Resource,
} from './db/schema';
import {
  clearLoginAttempts,
  clearSessionCookie,
  createSession,
  deleteSession,
  deleteSessionsForAdmin,
  hashPassword,
  loginRateLimited,
  readCookie,
  requireAdmin,
  sameOriginOnly,
  SESSION_COOKIE,
  setSessionCookie,
  userForToken,
  verifyPassword,
} from './auth';
import type {
  AdminResource,
  AdminResourceRow,
  AdminStats,
  CategoryRef,
  CategorySummary,
  CountyRef,
  CountyHubSummary,
  CountySummary,
  Page,
  PublicResource,
  ResourceInput,
} from '../shared/api-types';
import { DIRECTORY_PAGE_SIZE, serviceAreaLabel } from '../shared/api-types';
import { slugify } from '../shared/slug';
import { exportCsv, exportWorkbook } from './export';
import { adminWhere, anyTermFilter, categoriesFor, countiesFor, inAnyCategory, hasPhone, inCategory, mergedTarget, OUTER_CATEGORY_ID, phoneFilter, servesCounty, tagsFor, termsFilter } from './queries';
import { countTerms, normalizeSearch, parseSearch, phoneSearch, signalScore } from '../shared/search-query';
import type { GoneListing, SearchMatch } from '../shared/api-types';
import { logAction, logSearch, needsCsv, needsReport } from './search-log';
import { isCrawler } from './robots';
import { cached, clearCache } from './cache';
import { adminContactRouter, contactRouter } from './contact/routes';
import { adminBlogRouter, adminMediaRouter, blogRouter } from './blog/routes';
import { discoveryRouter } from './discovery/routes';
import { adminSubmissionRouter, submissionRouter } from './submissions/routes';
import { handle, HttpError, parse } from './http';
import { locate } from './locate';

// ---------- validation ----------

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => v || null);

const resourceInputSchema = z
  .object({
  name: z.string().trim().min(1, 'Name is required').max(200),
  statewide: z.boolean(),
  countyIds: z.array(z.number().int().positive()).max(58),
  ein: optionalText(12).refine((v) => !v || /^\d{9}$/.test(v), 'EIN must be 9 digits'),
  website: optionalText(500).transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v)),
  phone: optionalText(100),
  address: optionalText(300),
  mission: optionalText(4000),
  services: optionalText(8000),
  notes: optionalText(8000),
  internalNotes: optionalText(8000),
  contactPerson: optionalText(200),
  contactPhone: optionalText(100),
  contactEmail: optionalText(200).refine((v) => !v || z.email().safeParse(v).success, 'Not a valid email'),
  verificationStatus: z.enum(['verified', 'needs_verification']),
  verifiedAt: z.iso.datetime().nullish().transform((v) => (v ? new Date(v) : null)),
  duplicateGroup: optionalText(200),
  isActive: z.boolean(),
  categoryIds: z.array(z.number().int().positive()).min(1, 'Pick at least one category'),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(60)).max(60),
  })
  .refine((v) => v.statewide || v.countyIds.length > 0, {
    path: ['countyIds'],
    message: 'Pick at least one county, or mark it statewide',
  });

const categoryInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: optionalText(1000),
  sortOrder: z.number().int().min(0).max(9999),
});

function idParam(req: Request): number {
  const id = Number(req.params['id']);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Bad id');
  return id;
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);

function toPublic(r: Resource, cats: CategoryRef[], tagNames: string[], areas: CountyRef[]): PublicResource {
  return {
    id: r.id,
    name: r.name,
    statewide: r.statewide,
    counties: areas,
    website: r.website,
    phone: r.phone,
    address: r.address,
    mission: r.mission,
    services: r.services,
    notes: r.notes,
    nonprofit: r.ein != null,
    verificationStatus: r.verificationStatus,
    verifiedAt: iso(r.verifiedAt),
    updatedAt: iso(r.updatedAt) ?? new Date(0).toISOString(),
    categories: cats,
    tags: tagNames,
  };
}

async function categorySummaries(includeArchived: boolean): Promise<CategorySummary[]> {
  return db
    .select({
      id: categories.id,
      slug: categories.slug,
      name: categories.name,
      description: categories.description,
      sortOrder: categories.sortOrder,
      resourceCount: sql<number>`(select count(*) from ${resourceCategories} rc
        join ${resources} r on r.id = rc.resource_id
        where rc.category_id = ${OUTER_CATEGORY_ID} ${includeArchived ? sql`` : sql`and r.is_active = 1`})`,
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

async function assertEinFree(ein: string | null, exceptId: number | null): Promise<void> {
  if (!ein) return;
  const [other] = await db.select({ id: resources.id, name: resources.name }).from(resources).where(eq(resources.ein, ein));
  if (other && other.id !== exceptId) throw new HttpError(409, `EIN ${ein} is already used by “${other.name}”.`);
}

/** Saving a listing with an EIN marks the matching IRS discovery as added, so it leaves the queue. */
async function linkDiscovery(
  tx: Pick<typeof db, 'update'>,
  ein: string | null,
  resourceId: number,
  reviewer: string,
): Promise<void> {
  if (!ein) return;
  await tx
    .update(discoveries)
    .set({ status: 'approved', resourceId, reviewedAt: new Date(), reviewedBy: reviewer })
    .where(eq(discoveries.ein, ein));
}

async function countySummaries(): Promise<CountySummary[]> {
  return db
    .select({
      id: counties.id,
      slug: counties.slug,
      name: counties.name,
      resourceCount: sql<number>`(select count(*) from ${resourceCounties} rcy
        join ${resources} r on r.id = rcy.resource_id
        where rcy.county_id = ${sql.raw('"counties"."id"')} and r.is_active = 1)`,
    })
    .from(counties)
    .orderBy(asc(counties.name));
}

async function countyHubSummary(slug: string): Promise<CountyHubSummary | null> {
  const [county] = await db.select({ id: counties.id, slug: counties.slug, name: counties.name }).from(counties).where(eq(counties.slug, slug));
  if (!county) return null;
  const serves = sql`(r.statewide = 1 or exists (select 1 from ${resourceCounties} rcy where rcy.resource_id = r.id and rcy.county_id = ${county.id}))`;
  const [{ total }] = await db.all<{ total: number }>(
    sql`select count(*) as total from ${resources} r where r.is_active = 1 and r.verification_status = 'verified' and ${serves}`,
  );
  const rows = await db.all<{ id: number; slug: string; name: string; description: string | null; sortOrder: number; resourceCount: number }>(
    sql`select c.id, c.slug, c.name, c.description, c.sort_order as sortOrder, count(*) as resourceCount
        from ${categories} c
        join ${resourceCategories} rc on rc.category_id = c.id
        join ${resources} r on r.id = rc.resource_id
        where r.is_active = 1 and ${serves}
        group by c.id
        order by resourceCount desc, c.name asc`,
  );
  return {
    county,
    total: Number(total),
    categories: rows.map((r) => ({ ...r, resourceCount: Number(r.resourceCount) })),
  };
}

async function replaceLinks(
  tx: Pick<typeof db, 'insert' | 'delete' | 'select'>,
  id: number,
  input: Pick<ResourceInput, 'categoryIds' | 'tags' | 'countyIds'>,
) {
  await tx.delete(resourceCategories).where(eq(resourceCategories.resourceId, id));
  await tx.insert(resourceCategories).values(input.categoryIds.map((categoryId) => ({ resourceId: id, categoryId })));

  await tx.delete(resourceCounties).where(eq(resourceCounties.resourceId, id));
  const countyIds = [...new Set(input.countyIds)];
  if (countyIds.length) {
    await tx.insert(resourceCounties).values(countyIds.map((countyId) => ({ resourceId: id, countyId })));
  }

  await tx.delete(resourceTags).where(eq(resourceTags.resourceId, id));
  const names = [...new Set(input.tags)];
  if (names.length) {
    await tx
      .insert(tags)
      .values(names.map((name) => ({ name })))
      .onConflictDoNothing();
    const rows = await tx.select({ id: tags.id, name: tags.name }).from(tags).where(inArray(tags.name, names));
    const idByName = new Map(rows.map((t) => [t.name, t.id]));
    await tx
      .insert(resourceTags)
      .values(names.map((name, position) => ({ resourceId: id, tagId: idByName.get(name)!, position })));
  }
}

async function adminResource(id: number): Promise<AdminResource> {
  const [r] = await db.select().from(resources).where(eq(resources.id, id));
  if (!r) throw new HttpError(404, 'Resource not found');
  const cats = (await categoriesFor([id])).get(id) ?? [];
  const tagNames = (await tagsFor([id])).get(id) ?? [];
  const areas = (await countiesFor([id])).get(id) ?? [];

  let duplicates: AdminResource['duplicates'] = [];
  if (r.duplicateGroup) {
    const others = await db
      .select({ id: resources.id, name: resources.name })
      .from(resources)
      .where(and(eq(resources.duplicateGroup, r.duplicateGroup), sql`${resources.id} <> ${id}`));
    const otherCats = await categoriesFor(others.map((o) => o.id));
    duplicates = others.map((o) => ({ ...o, categories: (otherCats.get(o.id) ?? []).map((c) => c.name) }));
  }

  return {
    id: r.id,
    name: r.name,
    statewide: r.statewide,
    countyIds: areas.map((c) => c.id),
    counties: areas,
    ein: r.ein,
    website: r.website,
    phone: r.phone,
    address: r.address,
    mission: r.mission,
    services: r.services,
    notes: r.notes,
    internalNotes: r.internalNotes,
    contactPerson: r.contactPerson,
    contactPhone: r.contactPhone,
    contactEmail: r.contactEmail,
    verificationStatus: r.verificationStatus,
    verifiedAt: iso(r.verifiedAt),
    duplicateGroup: r.duplicateGroup,
    isActive: r.isActive,
    categoryIds: cats.map((c) => c.id),
    categories: cats,
    tags: tagNames,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    updatedBy: r.updatedBy,
    duplicates,
  };
}

// ---------- routes ----------

/**
 * How long the public category and county counts are reused before Turso is asked again. They
 * appear on nearly every page, so caching them removes most of the site's database reads.
 */
const FACET_CACHE_MS = 10 * 60 * 1000;

/** Database rule: 211 is listed last in every list, not first because "2" sorts before letters. */
const TWO_ONE_ONE_LAST = sql`case when ${resources.name} like '211%' then 1 else 0 end`;

export const api = Router();
api.use(express.json({ limit: '200kb' }));
api.use(sameOriginOnly);
api.use('/submissions', submissionRouter);
api.use('/contact', contactRouter);
api.use('/posts', blogRouter);

// Public site ---------------------------------------------------------------

api.get(
  '/categories',
  handle(async (_req, res) => {
    res.set('Cache-Control', 'public, max-age=60');
    const summaries = await cached('public-categories', FACET_CACHE_MS, () => categorySummaries(false));
    res.json(summaries.filter((c) => c.resourceCount > 0));
  }),
);

/** Whether a listing's text names one of the towns typed in the search, as whole words. */
function inTown(text: string, towns: string[] | undefined): boolean {
  if (!towns?.length) return false;
  const t = ` ${normalizeSearch(text)} `;
  return towns.some((town) => t.includes(` ${town} `));
}

/** Below this many word matches, a search also shows the categories its wording points to. */
const FEW_WORD_MATCHES = 5;

api.get(
  '/resources',
  handle(async (req, res) => {
    const q = String(req.query['q'] ?? '');
    // "diapers in roseville" searches for diapers in Placer County. A county picked in the
    // dropdown wins over a place typed in the search.
    let parsed = parseSearch(q);
    const categorySlug = String(req.query['category'] ?? '');

    const filters: (SQL | undefined)[] = [eq(resources.isActive, true)];
    const countyFilter = async (typed: string | undefined): Promise<SQL | undefined> => {
      const county = String(req.query['county'] ?? '') || typed;
      if (!county) return undefined;
      const [row] = await db.select({ id: counties.id }).from(counties).where(eq(counties.slug, county));
      if (!row) throw new HttpError(404, 'County not found');
      return servesCounty(row.id);
    };
    let inCounty = await countyFilter(parsed.county);
    if (categorySlug) {
      const [cat] = await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, categorySlug));
      if (!cat) throw new HttpError(404, 'Category not found');
      filters.push(inCategory(cat.id));
    }

    let terms = parsed.terms;
    let loose = parsed.loose;
    let needs = parsed.needs ?? [];
    const phone = phoneSearch(q);
    let phrase = normalizeSearch(q).trim();
    const fetch = async (textFilter: SQL | undefined) => {
      const rows = await db
        .select()
        .from(resources)
        .where(and(...filters, inCounty, textFilter))
        .orderBy(TWO_ONE_ONE_LAST, asc(resources.name))
        .limit(300);
      const [tagMap, catMap] = await Promise.all([tagsFor(rows.map((r) => r.id)), categoriesFor(rows.map((r) => r.id))]);
      // The index matches anywhere inside a word; count only terms that start a word, so
      // "rent" finds "rental" but not "parent".
      return rows.map((r) => {
        const text = [r.name, r.services, r.mission, r.address, r.notes, ...(tagMap.get(r.id) ?? [])].filter(Boolean).join(' ');
        const slugs = (catMap.get(r.id) ?? []).map((c) => c.slug);
        return {
          r,
          tags: tagMap.get(r.id) ?? [],
          hits: countTerms(text, terms, loose),
          nameHits: countTerms(r.name, terms, loose),
          // The whole search as typed appears in the name ("Sacramento Food Bank"). Place words
          // are taken out of the terms to filter by county, so without this a name that includes
          // the place loses to listings that merely mention food banks.
          wholeName: phrase.length > 2 && ` ${normalizeSearch(r.name)} `.includes(` ${phrase} `),
          // A tag that is the whole search ("child care assistance"), for searches of two or more words.
          wholeTag: phrase.includes(' ') && (tagMap.get(r.id) ?? []).some((t) => normalizeSearch(t) === phrase),
          crisisLine: slugs.includes('crisis-help-lines'),
          inNeed: slugs.some((slug) => needs.includes(slug)),
          signals: needs.length ? signalScore(`${r.name} ${r.services ?? ''}`, needs) : 0,
          inTown: inTown(text, parsed.towns),
        };
      });
    };

    // 1. Listings with every word ("diapers" finds every listing that mentions diapers).
    type Found = Awaited<ReturnType<typeof fetch>>[number] & { match: SearchMatch };
    const allWords = async () =>
      (await fetch(await termsFilter(terms))).filter((f) => f.hits === terms.length).map((f) => ({ ...f, match: 'words' as const }));
    const asTyped = async (): Promise<Found[]> => {
      const all = terms.length || !needs.length ? await allWords() : [];
      if (all.length || !parsed.split?.terms.length) return all;
      // 1b. Nothing as typed: try the words with run-ons split ("shut offnotice" → "shut off notice").
      terms = parsed.split.terms;
      loose = parsed.split.loose;
      return allWords();
    };
    let found: Found[];
    if (phone) {
      // A phone number finds the listing it belongs to.
      const text = (r: Resource) => [r.phone, r.services, r.notes].filter(Boolean).join(' | ');
      found = (await fetch(phoneFilter(phone))).filter((f) => hasPhone(text(f.r), phone)).map((f) => ({ ...f, match: 'words' as const }));
    } else {
      found = await asTyped();
      // 1b2. Still nothing: try it with likely misspellings corrected ("homless shelter rosevile").
      if (!found.length && parsed.fixed) {
        parsed = parsed.fixed;
        phrase = parsed.text ?? phrase;
        ({ terms, loose } = parsed);
        needs = parsed.needs ?? [];
        inCounty = await countyFilter(parsed.county);
        found = await asTyped();
      }
    }
    // 1c. A long search ("need help asap paying my pg&e and smud bills") doesn't need every word:
    //     when few listings have them all, add listings with at least half of them. They rank
    //     below full matches because they match fewer words.
    //     Not for a described situation ("get paid to take care of my mom"): its wording already
    //     names the category, which step 2 adds, and half-matches there are mostly noise.
    if (!phone && terms.length >= 3 && found.length < FEW_WORD_MATCHES && !parsed.situation) {
      const seen = new Set(found.map((f) => f.r.id));
      const required = Math.max(2, Math.ceil(terms.length / 2));
      const most = (await fetch(await anyTermFilter(terms))).filter((f) => !seen.has(f.r.id) && f.hits >= required);
      found = [...found, ...most.map((f) => ({ ...f, match: 'words' as const }))];
    }
    // 2. When the words alone find little, add listings in the categories the wording points to
    //    ("i am hungry" → Food, "my husband hits me" → Domestic Violence and crisis lines).
    //    A plain word that already finds plenty ("diapers") isn't padded with a whole category.
    if (needs.length && (found.length < FEW_WORD_MATCHES || parsed.crisis)) {
      const seen = new Set(found.map((f) => f.r.id));
      const kind: SearchMatch = parsed.situation ? 'need' : 'related';
      found = [...found, ...(await fetch(inAnyCategory(needs))).filter((f) => !seen.has(f.r.id)).map((f) => ({ ...f, match: kind }))];
    }
    // 3. Still nothing: show the listings that match the most words instead of nothing.
    if (!phone && !found.length && terms.length > 1) {
      const partial = (await fetch(await anyTermFilter(terms))).filter((f) => f.hits > 0);
      const best = Math.max(0, ...partial.map((f) => f.hits));
      found = partial.filter((f) => f.hits === best).map((f) => ({ ...f, match: 'partial' as const }));
    }
    // Order by relevance: a name containing the whole search counts most, then the listing's name matching the search ("Roseville Home
    // Start"), then words matched, then signs it's the core service for the need ("nowhere to
    // sleep" → emergency shelters), then being in that category. Crisis wording lifts crisis
    // lines. A town typed in the search ("food pantry loomis") lifts listings in that town above
    // the rest of the county. A listing with every word of a two-word-or-longer search goes ahead of
    // listings added only because they share its category ("winter shelter folsom" → the Folsom
    // winter shelter before every other shelter). 211 stays last.
    const is211 = (name: string) => /^211/.test(name);
    const score = (f: (typeof found)[number]) =>
      (f.wholeName ? 50 : 0) + (f.wholeTag ? 6 : 0) + f.nameHits * 10 + f.hits * 3 + f.signals * 2 + (f.inNeed ? 1 : 0) + (parsed.crisis && f.crisisLine ? 4 : 0) + (f.inTown ? 8 : 0) +
      (!parsed.situation && terms.length > 1 && f.hits === terms.length ? 12 : 0);
    found.sort(
      (a, b) =>
        Number(is211(a.r.name)) - Number(is211(b.r.name)) || score(b) - score(a) || a.r.name.localeCompare(b.r.name),
    );

    const ids = found.map((f) => f.r.id);
    const [cats, areas] = await Promise.all([categoriesFor(ids), countiesFor(ids)]);
    res.set('Cache-Control', 'public, max-age=60');
    res.json(found.map((f) => ({ ...toPublic(f.r, cats.get(f.r.id) ?? [], f.tags, areas.get(f.r.id) ?? []), match: f.match })));
  }),
);

api.get(
  '/resources/directory',
  handle(async (req, res) => {
    const page = Math.max(Math.trunc(Number(req.query['page'])) || 1, 1);
    const county = String(req.query['county'] ?? '');

    const filters: (SQL | undefined)[] = [eq(resources.isActive, true)];
    if (county) {
      const [row] = await db.select({ id: counties.id }).from(counties).where(eq(counties.slug, county));
      if (!row) throw new HttpError(404, 'County not found');
      filters.push(servesCounty(row.id));
    }
    const where = and(...filters);

    const [[{ total }], rows] = await Promise.all([
      db.select({ total: count() }).from(resources).where(where),
      db
        .select()
        .from(resources)
        .where(where)
        .orderBy(TWO_ONE_ONE_LAST, asc(resources.name), asc(resources.id))
        .limit(DIRECTORY_PAGE_SIZE)
        .offset((page - 1) * DIRECTORY_PAGE_SIZE),
    ]);
    const ids = rows.map((r) => r.id);
    const [cats, tagMap, areas] = await Promise.all([categoriesFor(ids), tagsFor(ids), countiesFor(ids)]);
    res.set('Cache-Control', 'public, max-age=60');
    res.json({
      items: rows.map((r) => toPublic(r, cats.get(r.id) ?? [], tagMap.get(r.id) ?? [], areas.get(r.id) ?? [])),
      total,
    });
  }),
);

api.get(
  '/resources/:id',
  handle(async (req, res) => {
    const id = idParam(req);
    const [r] = await db.select().from(resources).where(eq(resources.id, id));
    if (!r?.isActive) {
      // A listing that's gone: say where it went if it was merged, and otherwise what kind of help
      // it was, so its page can point to similar listings instead of a dead end.
      const body: GoneListing = { error: 'Resource not found' };
      if (r) {
        const [cats, areas, movedTo] = await Promise.all([categoriesFor([id]), countiesFor([id]), mergedTarget(id)]);
        body.gone = { name: r.name, categories: cats.get(id) ?? [], counties: areas.get(id) ?? [] };
        if (movedTo) body.movedTo = movedTo;
      }
      res.set('Cache-Control', 'public, max-age=60');
      res.status(404).json(body);
      return;
    }
    const [cats, tagMap, areas] = await Promise.all([categoriesFor([id]), tagsFor([id]), countiesFor([id])]);
    res.set('Cache-Control', 'public, max-age=60');
    res.json(toPublic(r, cats.get(id) ?? [], tagMap.get(id) ?? [], areas.get(id) ?? []));
  }),
);

/** Chat widget: "95678" / "Roseville" / "placer county" → a California county. */
api.get(
  '/locate',
  handle(async (req, res) => {
    const q = String(req.query['q'] ?? '').slice(0, 100);
    res.set('Cache-Control', 'public, max-age=3600');
    res.json(await locate(q));
  }),
);

/** A county hub page: listing total + categories with their counts in that county, largest first. */
api.get(
  '/counties/:slug/summary',
  handle(async (req, res) => {
    const slug = String(req.params['slug']);
    res.set('Cache-Control', 'public, max-age=300');
    const summary = await cached(`county-summary-${slug}`, FACET_CACHE_MS, () => countyHubSummary(slug));
    if (!summary) throw new HttpError(404, 'County not found');
    res.json(summary);
  }),
);

/** Counties with at least one live listing, for the public "Where are you?" picker. */
api.get(
  '/counties',
  handle(async (_req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    const summaries = await cached('public-counties', FACET_CACHE_MS, countySummaries);
    res.json(summaries.filter((c) => c.resourceCount > 0));
  }),
);

// Auth ----------------------------------------------------------------------

api.post(
  '/auth/login',
  handle(async (req, res) => {
    const { email, password } = parse(
      z.object({ email: z.string().trim().toLowerCase().min(1), password: z.string().min(1) }),
      req.body,
    );
    const limitKey = `${req.ip}|${email}`;
    if (loginRateLimited(limitKey)) throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.');

    const [admin] = await db.select().from(admins).where(eq(admins.email, email));
    if (!admin || !(await verifyPassword(password, admin.passwordHash))) {
      throw new HttpError(401, 'Email or password is incorrect.');
    }
    clearLoginAttempts(limitKey);
    await db.update(admins).set({ lastLoginAt: new Date() }).where(eq(admins.id, admin.id));
    const { token, expiresAt } = await createSession(admin.id);
    setSessionCookie(req, res, token, expiresAt);
    res.json({ id: admin.id, email: admin.email, name: admin.name });
  }),
);

api.post(
  '/auth/logout',
  handle(async (req, res) => {
    const token = readCookie(req, SESSION_COOKIE);
    if (token) await deleteSession(token);
    clearSessionCookie(res);
    res.json({ ok: true });
  }),
);

api.get(
  '/auth/me',
  handle(async (req, res) => {
    const token = readCookie(req, SESSION_COOKIE);
    res.set('Cache-Control', 'no-store');
    res.json(token ? await userForToken(token) : null);
  }),
);

// Admin ---------------------------------------------------------------------

// Anonymous search records (off unless SEARCH_LOGGING=on). See src/server/search-log.ts.
const slug = z.string().trim().max(80).regex(/^[a-z0-9-]*$/);
api.post(
  '/events/search',
  handle(async (req, res) => {
    const body = parse(
      z.object({
        q: z.string().max(500).nullable(),
        county: slug.nullable(),
        category: slug.nullable(),
        topCategories: z.array(slug).max(10),
        resultCount: z.number().int().min(0).max(100000),
        matchedCount: z.number().int().min(0).max(100000),
        priorNeeds: z.array(slug).max(50),
        source: z.enum(['search', 'chat', 'category']),
      }),
      req.body,
    );
    // Crawlers that run the page's scripts (Googlebot renders pages) aren't people looking for help.
    if (isCrawler(req.get('user-agent'))) return void res.json({ id: null, needs: [] });
    res.json((await logSearch(body)) ?? { id: null, needs: [] });
  }),
);

api.post(
  '/events/action',
  handle(async (req, res) => {
    const body = parse(
      z.object({
        eventId: z.number().int().positive(),
        action: z.enum(['call', 'website', 'directions', 'view']),
        resourceId: z.number().int().positive().nullable(),
      }),
      req.body,
    );
    if (!isCrawler(req.get('user-agent'))) await logAction(body.eventId, body.action, body.resourceId);
    res.status(204).end();
  }),
);

const admin = Router();
admin.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  requireAdmin(req, res, next).catch(next);
});
// Any admin change (listings, categories, approvals) refreshes the cached public counts.
admin.use((req, res, next) => {
  if (req.method !== 'GET') res.on('finish', clearCache);
  next();
});

admin.post(
  '/password',
  handle(async (req, res) => {
    const { currentPassword, newPassword } = parse(
      z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(10, 'Use at least 10 characters') }),
      req.body,
    );
    const user = res.locals.user!;
    const [row] = await db.select().from(admins).where(eq(admins.id, user.id));
    if (!(await verifyPassword(currentPassword, row.passwordHash))) {
      throw new HttpError(400, 'Current password is incorrect.');
    }
    await db
      .update(admins)
      .set({ passwordHash: await hashPassword(newPassword), updatedAt: new Date() })
      .where(eq(admins.id, user.id));
    // Sign out other browsers, keep this one signed in.
    await deleteSessionsForAdmin(user.id);
    const { token, expiresAt } = await createSession(user.id);
    setSessionCookie(req, res, token, expiresAt);
    res.json({ ok: true });
  }),
);

admin.get(
  '/stats',
  handle(async (_req, res) => {
    const [row] = await db
      .select({
        total: count(),
        active: sql<number>`sum(${resources.isActive})`,
        needsVerification: sql<number>`sum(${resources.isActive} and ${resources.verificationStatus} = 'needs_verification')`,
        possibleDuplicates: sql<number>`sum(${resources.isActive} and ${resources.duplicateGroup} is not null)`,
      })
      .from(resources);
    const stats: AdminStats = {
      total: row.total,
      active: Number(row.active ?? 0),
      archived: row.total - Number(row.active ?? 0),
      needsVerification: Number(row.needsVerification ?? 0),
      possibleDuplicates: Number(row.possibleDuplicates ?? 0),
    };
    res.json(stats);
  }),
);

const SORT_COLUMNS = {
  name: resources.name,
  verificationStatus: resources.verificationStatus,
  verifiedAt: resources.verifiedAt,
  updatedAt: resources.updatedAt,
} as const;

admin.get(
  '/resources',
  handle(async (req, res) => {
    const q = req.query;
    const sortKey = String(q['sort'] ?? 'name') as keyof typeof SORT_COLUMNS;
    const sortColumn = SORT_COLUMNS[sortKey] ?? resources.name;
    const order = q['dir'] === 'desc' ? desc(sortColumn) : asc(sortColumn);
    const pageSize = Math.min(Math.max(Number(q['pageSize']) || 25, 1), 200);
    const page = Math.max(Number(q['page']) || 0, 0);

    const where = await adminWhere(q);
    const [{ total }] = await db.select({ total: count() }).from(resources).where(where);
    const rows = await db
      .select()
      .from(resources)
      .where(where)
      .orderBy(order, asc(resources.id))
      .limit(pageSize)
      .offset(page * pageSize);
    const [cats, areas] = await Promise.all([categoriesFor(rows.map((r) => r.id)), countiesFor(rows.map((r) => r.id))]);

    const body: Page<AdminResourceRow> = {
      total,
      items: rows.map((r) => ({
        id: r.id,
        name: r.name,
        serviceArea: serviceAreaLabel({ statewide: r.statewide, counties: areas.get(r.id) ?? [] }),
        phone: r.phone,
        website: r.website,
        verificationStatus: r.verificationStatus,
        verifiedAt: iso(r.verifiedAt),
        duplicateGroup: r.duplicateGroup,
        isActive: r.isActive,
        categories: (cats.get(r.id) ?? []).map((c) => c.name),
        updatedAt: r.updatedAt.toISOString(),
        updatedBy: r.updatedBy,
      })),
    };
    res.json(body);
  }),
);

admin.get(
  '/resources/:id',
  handle(async (req, res) => {
    res.json(await adminResource(idParam(req)));
  }),
);

admin.post(
  '/resources',
  handle(async (req, res) => {
    const input = parse(resourceInputSchema, req.body);
    const { categoryIds: _c, tags: _t, countyIds: _co, ...fields } = input;
    await assertEinFree(input.ein, null);
    const id = await db.transaction(async (tx) => {
      const [{ id }] = await tx
        .insert(resources)
        .values({ ...fields, updatedBy: res.locals.user!.email })
        .returning({ id: resources.id });
      await replaceLinks(tx, id, input);
      await linkDiscovery(tx, input.ein, id, res.locals.user!.email);
      return id;
    });
    res.status(201).json(await adminResource(id));
  }),
);

admin.put(
  '/resources/:id',
  handle(async (req, res) => {
    const id = idParam(req);
    const input = parse(resourceInputSchema, req.body);
    const { categoryIds: _c, tags: _t, countyIds: _co, ...fields } = input;
    await assertEinFree(input.ein, id);
    await db.transaction(async (tx) => {
      const [before] = await tx
        .select({ duplicateGroup: resources.duplicateGroup })
        .from(resources)
        .where(eq(resources.id, id));
      const updated = await tx
        .update(resources)
        .set({ ...fields, updatedBy: res.locals.user!.email, updatedAt: new Date() })
        .where(eq(resources.id, id))
        .returning({ id: resources.id });
      if (!updated.length) throw new HttpError(404, 'Resource not found');
      await replaceLinks(tx, id, input);
      await linkDiscovery(tx, input.ein, id, res.locals.user!.email);

      // If clearing this flag leaves a single listing in the group, that one isn't a duplicate either.
      const oldGroup = before?.duplicateGroup;
      if (oldGroup && oldGroup !== input.duplicateGroup) {
        const remaining = await tx
          .select({ id: resources.id })
          .from(resources)
          .where(eq(resources.duplicateGroup, oldGroup));
        if (remaining.length === 1) {
          await tx.update(resources).set({ duplicateGroup: null }).where(eq(resources.id, remaining[0].id));
        }
      }
    });
    res.json(await adminResource(id));
  }),
);

admin.get(
  '/counties',
  handle(async (_req, res) => {
    res.json(await countySummaries());
  }),
);

admin.use('/discovery', discoveryRouter);
admin.use('/submissions', adminSubmissionRouter);
admin.use('/messages', adminContactRouter);
admin.use('/posts', adminBlogRouter);
admin.use('/media', adminMediaRouter);

admin.get(
  '/export.csv',
  handle(async (req, res) => exportCsv(req, res)),
);

admin.get(
  '/export.xlsx',
  handle(async (_req, res) => exportWorkbook(res)),
);

admin.get(
  '/categories',
  handle(async (_req, res) => {
    res.json(await categorySummaries(true));
  }),
);

admin.post(
  '/categories',
  handle(async (req, res) => {
    const input = parse(categoryInputSchema, req.body);
    const slug = slugify(input.name);
    const [existing] = await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, slug));
    if (existing) throw new HttpError(409, 'A category with that name already exists.');
    const [row] = await db
      .insert(categories)
      .values({ ...input, slug })
      .returning();
    res.status(201).json(row);
  }),
);

admin.put(
  '/categories/:id',
  handle(async (req, res) => {
    // The slug (public URL) stays fixed when a category is renamed so existing links keep working.
    const input = parse(categoryInputSchema, req.body);
    const [row] = await db
      .update(categories)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(categories.id, idParam(req)))
      .returning();
    if (!row) throw new HttpError(404, 'Category not found');
    res.json(row);
  }),
);

admin.delete(
  '/categories/:id',
  handle(async (req, res) => {
    const id = idParam(req);
    const [{ used }] = await db
      .select({ used: count() })
      .from(resourceCategories)
      .where(eq(resourceCategories.categoryId, id));
    if (used > 0) throw new HttpError(409, `Move or remove its ${used} listings first.`);
    await db.delete(categories).where(eq(categories.id, id));
    res.json({ ok: true });
  }),
);

admin.get(
  '/tags',
  handle(async (req, res) => {
    const q = String(req.query['q'] ?? '').trim().toLowerCase();
    const rows = await db
      .select({ name: tags.name })
      .from(tags)
      .where(q ? like(tags.name, `${q}%`) : undefined)
      .orderBy(asc(tags.name))
      .limit(20);
    res.json(rows.map((r) => r.name));
  }),
);

admin.get(
  '/needs',
  handle(async (req, res) => {
    const days = Math.min(Math.max(Math.trunc(Number(req.query['days'])) || 30, 1), 366);
    res.json(await needsReport(days));
  }),
);

admin.get(
  '/needs.csv',
  handle(async (req, res) => {
    const days = Math.min(Math.max(Math.trunc(Number(req.query['days'])) || 30, 1), 366);
    const report = await needsReport(days);
    res
      .type('text/csv')
      .set('Content-Disposition', `attachment; filename="cares-needs-${report.from}-to-${report.to}.csv"`)
      .send(needsCsv(report));
  }),
);

api.use('/admin', admin);

api.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
api.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});
