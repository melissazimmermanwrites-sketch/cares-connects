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
