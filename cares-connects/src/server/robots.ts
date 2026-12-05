import { isDevelopmentHost } from '../shared/hosts';

/**
 * Decides which responses tell search engines to stay away. Every *.netlify.app address is a
 * development or preview copy, so it's hidden however that deploy is configured, while the real
 * domain is unaffected even when it's served from Netlify too. Reads the Host header rather than
 * X-Forwarded-Host, which a visitor could set.
 */
export function shouldNoindex(
  host: string | undefined,
  path: string,
  noindexEnv?: string,
): boolean {
  return (
    noindexEnv === 'true' ||
    isDevelopmentHost(host) ||
    path.startsWith('/admin') ||
    path.startsWith('/api')
  );
}

/**
 * www.caresconnects.org answers with a 301 to the same path on caresconnects.org, so search
 * engines see one site. (Canonical tags already point there; this makes it explicit.)
 */
export function wwwRedirect(host: string | undefined, originalUrl: string): string | null {
  const h = (host ?? '').toLowerCase().split(':')[0];
  return h.startsWith('www.') && h.endsWith('caresconnects.org')
    ? `https://${h.slice(4)}${originalUrl}`
    : null;
}

/**
 * Search engines, SEO tools and AI crawlers, judged by User-Agent. Used to keep them from running
 * live searches (each one reads the database, which is billed by rows read). Not a security check:
 * a crawler can lie about its User-Agent, and robots.txt asks the honest ones to stay off search
 * pages anyway. Matches names ending in "bot" (Googlebot, bingbot, SemrushBot, AhrefsBot, GPTBot,
 * ClaudeBot...) and other common crawler words, but not the Cubot phone brand or plain HTTP
 * clients like Node's fetch, which the post-deploy search check uses.
 */
const CRAWLER_UA =
  /bot(?:[\s/;)\-_]|$)|crawl|spider|slurp|semrush|ahrefs|facebookexternalhit|lighthouse|headlesschrome|bytespider|dataforseo|screaming frog/i;

export function isCrawler(userAgent: string | undefined): boolean {
  if (!userAgent) return false;
  return CRAWLER_UA.test(userAgent) && !/\bcubot\b/i.test(userAgent);
}

/**
 * Where a crawler that asks for a live search goes instead: /find?q=... sends it to the plain
 * /find page (301), and the search API answers 403. Real visitors are never affected. Returns
 * null when the request is fine as it is.
 */
export function crawlerSearchBlock(
  userAgent: string | undefined,
  path: string,
  q: unknown,
): { redirect: string } | { status: 403 } | null {
  if (typeof q !== 'string' || !q.trim() || !isCrawler(userAgent)) return null;
  if (path === '/find') return { redirect: '/find' };
  if (path === '/api/resources') return { status: 403 };
  return null;
}
