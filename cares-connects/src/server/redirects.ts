import { Router } from 'express';

/**
 * Permanent redirects from the old LeadConnector site's addresses, which Google still has on file,
 * so links and search history carry over instead of ending on "not found".
 */
export const legacyRedirects = Router();

legacyRedirects.get('/home', (_req, res) => res.redirect(301, '/'));
legacyRedirects.get('/find-help', (_req, res) => res.redirect(301, '/find'));
legacyRedirects.get('/post/:slug', (req, res) => res.redirect(301, `/blog/${encodeURIComponent(req.params['slug'] ?? '')}`));

/**
 * Listings replaced by a guide rather than by another listing (merged_into can only point to a
 * listing). #181, the combined Placer and Sacramento IHSS listing, competed with the two county
 * listings (#281, #335) for the same searches (Melissa, Dec 27, 2026). Deploy only once the guide
 * is published. Matches the bare id and any name after it.
 */
const LISTING_GUIDES: Record<string, string> = {
  '181': '/blog/get-paid-to-care-for-a-family-member-ihss',
};

legacyRedirects.get('/resource/:param', (req, res, next) => {
  const id = /^(\d+)(?:-|$)/.exec(req.params['param'] ?? '')?.[1];
  const to = id ? LISTING_GUIDES[id] : undefined;
  if (!to) return next();
  res.redirect(301, to);
});
