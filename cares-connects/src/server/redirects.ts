import { Router } from 'express';

/**
 * Permanent redirects from the old LeadConnector site's addresses, which Google still has on file,
 * so links and search history carry over instead of ending on "not found".
 */
export const legacyRedirects = Router();

legacyRedirects.get('/home', (_req, res) => res.redirect(301, '/'));
legacyRedirects.get('/find-help', (_req, res) => res.redirect(301, '/find'));
legacyRedirects.get('/post/:slug', (req, res) => res.redirect(301, `/blog/${encodeURIComponent(req.params['slug'] ?? '')}`));
