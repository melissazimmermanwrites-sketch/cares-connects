import { legacyRedirects } from './redirects';
import { type NextFunction, type Request, type Response, Router } from 'express';
import { asc, eq } from 'drizzle-orm';
import { db } from './db/client';
import { categories, resources } from './db/schema';
import { livePostsForSitemap, mediaRouter } from './blog/routes';
import { shouldNoindex } from './robots';
import { resourceIdFromParam, resourceParam } from '../shared/slug';
import { mergedTarget } from './queries';
import { COUNTY_HUBS } from '../shared/county-hubs';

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
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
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

siteFiles.use(mediaRouter);

siteFiles.use(legacyRedirects);

/**
 * A listing archived as a duplicate sends its old address to the listing that was kept (301), so
 * links and search results carry over. Other archived listings render a 404 page that points to
 * similar help (see resource-detail).
 */
siteFiles.get('/resource/:param', async (req, res, next) => {
  try {
    const id = resourceIdFromParam(req.params['param'] ?? '');
    if (!Number.isFinite(id)) return next();
    const target = await mergedTarget(id);
    if (!target) return next();
    res.set('Cache-Control', 'public, max-age=3600');
    res.redirect(301, `/resource/${resourceParam(target)}`);
  } catch (err) {
    next(err);
  }
});

siteFiles.get('/robots.txt', (_req, res) => {
  res.type('text/plain').set('Cache-Control', 'public, max-age=3600');
  res.send(['User-agent: *', 'Disallow: /admin', 'Disallow: /api/', '', `Sitemap: ${SITE_URL}/sitemap.xml`, ''].join('\n'));
});

const xmlEscape = (s: string) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

siteFiles.get('/sitemap.xml', async (_req, res, next) => {
  try {
    const [cats, live, posts] = await Promise.all([
      db.select({ slug: categories.slug, updatedAt: categories.updatedAt }).from(categories).orderBy(asc(categories.sortOrder)),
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
