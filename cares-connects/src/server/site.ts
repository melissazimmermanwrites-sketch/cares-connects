import { legacyRedirects } from './redirects';
import { type NextFunction, type Request, type Response, Router } from 'express';
import { asc, eq } from 'drizzle-orm';
import { db } from './db/client';
import { categories, resources } from './db/schema';
import { livePostsForSitemap, mediaRouter } from './blog/routes';
import { crawlerSearchBlock, shouldNoindex, wwwRedirect } from './robots';
import { listingRedirect, resourceIdFromParam, resourceParam } from '../shared/slug';
import { mergedTarget } from './queries';
import { COUNTY_HUBS, countyHub } from '../shared/county-hubs';
import { publishedCountyCategories } from '../shared/county-category-content';

/** Public origin for sitemap links. Set SITE_URL in production if the domain changes. */
const SITE_URL = (process.env['SITE_URL'] ?? 'https://caresconnects.org').replace(/\/$/, '');

/**
 * Security headers for every response.
 * HSTS is only sent over HTTPS (browsers ignore it on plain HTTP anyway). It starts at one year
 * without includeSubDomains/preload; add those once every caresconnects.org subdomain serves HTTPS.
 */
export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  );
  // Narrow CSP that doesn't fight Angular's inline hydration scripts: no framing, no plugins,
  // forms and <base> stay on this origin.
  res.setHeader(
    'Content-Security-Policy',
    "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  );
  // NOINDEX=true on test/staging deploys keeps them out of search results entirely.
  if (shouldNoindex(req.get('host'), req.path, process.env['NOINDEX'])) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  next();
}

export const siteFiles = Router();

siteFiles.use((req, res, next) => {
  const to = wwwRedirect(req.get('host'), req.originalUrl);
  if (to) return res.redirect(301, to);
  next();
});

/**
 * Crawlers don't get live searches: every search reads the database, and search result pages
 * aren't meant for search engines anyway (robots.txt asks them to skip /find?, this catches the
 * ones that don't listen). See crawlerSearchBlock.
 */
siteFiles.use((req, res, next) => {
  const block = crawlerSearchBlock(req.get('user-agent'), req.path, req.query['q']);
  if (!block) return next();
  if ('redirect' in block) return res.redirect(301, block.redirect);
  res.status(block.status).json({ error: 'Search is for people looking for help, not crawlers.' });
});

siteFiles.use(mediaRouter);

siteFiles.use(legacyRedirects);

/**
 * Listing addresses that aren't the listing's current one:
 * - a renamed listing's old address (or a bare "12" link) gets a 301 to its current address, so
 *   search engines keep one address per listing (Melissa, Dec 20, 2026);
 * - a listing archived as a duplicate sends its old address to the listing that was kept (301), so
 *   links and search results carry over. Other archived listings render a 404 page that points to
 *   similar help (see resource-detail).
 * One indexed read either way, the same as before.
 */
siteFiles.get('/resource/:param', async (req, res, next) => {
  try {
    const param = req.params['param'] ?? '';
    const id = resourceIdFromParam(param);
    if (!Number.isFinite(id)) return next();
    const [row] = await db
      .select({ id: resources.id, name: resources.name, isActive: resources.isActive })
      .from(resources)
      .where(eq(resources.id, id));
    if (!row) return next();
    if (row.isActive) {
      const to = listingRedirect(param, row);
      if (!to) return next();
      res.set('Cache-Control', 'public, max-age=3600');
      return res.redirect(301, to);
    }
    const target = await mergedTarget(id);
    if (!target) return next();
    res.set('Cache-Control', 'public, max-age=3600');
    res.redirect(301, `/resource/${resourceParam(target)}`);
  } catch (err) {
    next(err);
  }
});

/**
 * Cloudflare adds its own managed block (content signals and AI-training crawler rules) above
 * this. /admin is deliberately not disallowed: it answers with X-Robots-Tag: noindex, and a
 * crawler that is blocked from a page never sees its noindex. Search result pages (/find?q=...)
 * are disallowed: each one runs a live database search, and Melissa wants database reads spent on
 * people looking for help (Dec 5, 2026). Plain /find, categories, county hubs, the directory,
 * listings and blog posts stay open.
 */
siteFiles.get('/robots.txt', (_req, res) => {
  res.type('text/plain').set('Cache-Control', 'public, max-age=3600');
  res.send(
    ['User-agent: *', 'Disallow: /api/', 'Disallow: /find?', '', `Sitemap: ${SITE_URL}/sitemap.xml`, ''].join('\n'),
  );
});

/** A plain-text summary of the site for AI tools (llmstxt.org). */
siteFiles.get('/llms.txt', async (_req, res, next) => {
  try {
    const cats = await db
      .select({ name: categories.name, slug: categories.slug })
      .from(categories)
      .orderBy(asc(categories.sortOrder));
    const body = [
      '# CARES Connects',
      '',
      '> A free, nonprofit directory of verified local help in Placer County and Sacramento County, California: food, housing and shelter, utilities, health care, mental health, legal aid, jobs and more. Every listing is a nonprofit or government program, checked for an active presence before it is published.',
      '',
      'CARES Connects (Community Alliance of Resources, Education, and Support) is a California nonprofit public benefit corporation. Listings give phone numbers, addresses, hours, eligibility notes and the area each program serves. In an emergency, call 911; for help finding services by phone, call 211.',
      '',
      '## Start here',
      `- [Find help](${SITE_URL}/find): search by need and place`,
      ...COUNTY_HUBS.map(
        (h) => `- [${h.name} County](${SITE_URL}${h.path}): programs serving ${h.name} County`,
      ),
      `- [All listings](${SITE_URL}/resources): every program, A to Z`,
      '',
      '## Categories',
      ...cats.map((c) => `- [${c.name}](${SITE_URL}/category/${c.slug})`),
      '',
      '## More',
      `- [About CARES Connects](${SITE_URL}/about)`,
      `- [Blog](${SITE_URL}/blog): guides to local programs`,
      `- [Sitemap](${SITE_URL}/sitemap.xml)`,
      '',
    ].join('\n');
    res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(body);
  } catch (err) {
    next(err);
  }
});

const xmlEscape = (s: string) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

siteFiles.get('/sitemap.xml', async (_req, res, next) => {
  try {
    const [cats, live, posts] = await Promise.all([
      db
        .select({ slug: categories.slug, updatedAt: categories.updatedAt })
        .from(categories)
        .orderBy(asc(categories.sortOrder)),
      db
        .select({ id: resources.id, name: resources.name, updatedAt: resources.updatedAt })
        .from(resources)
        .where(eq(resources.isActive, true))
        .orderBy(asc(resources.id)),
      livePostsForSitemap(),
    ]);
    const entry = (path: string, lastmod?: Date, priority = '0.5') =>
      `  <url><loc>${xmlEscape(SITE_URL + path)}</loc>${lastmod ? `<lastmod>${lastmod.toISOString().slice(0, 10)}</lastmod>` : ''}<priority>${priority}</priority></url>`;
    const body = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      entry('/', undefined, '1.0'),
      entry('/find', undefined, '0.9'),
      entry('/resources', undefined, '0.8'),
      entry('/list-your-organization', undefined, '0.5'),
      entry('/about', undefined, '0.5'),
      entry('/contact', undefined, '0.5'),
      entry('/donate', undefined, '0.5'),
      entry('/privacy', undefined, '0.3'),
      ...COUNTY_HUBS.map((h) => entry(h.path, undefined, '0.9')),
      ...publishedCountyCategories().flatMap(({ county, category }) => {
        const hub = countyHub(county);
        return hub ? [entry(`${hub.path}/${category}`, undefined, '0.8')] : [];
      }),
      ...cats.map((c) => entry(`/category/${c.slug}`, c.updatedAt, '0.8')),
      ...live.map((r) => entry(`/resource/${resourceParam(r)}`, r.updatedAt, '0.6')),
      entry('/blog', undefined, '0.7'),
      ...posts.map((p) => entry(`/blog/${p.slug}`, p.updatedAt, '0.6')),
      '</urlset>',
      '',
    ].join('\n');
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(body);
  } catch (err) {
    next(err);
  }
});
