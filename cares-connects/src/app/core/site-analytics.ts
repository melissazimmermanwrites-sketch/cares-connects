import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { ANALYTICS_HOSTS, GA_MEASUREMENT_ID } from '../public/site-content';
import { REPORTABLE_NEEDS } from '../../shared/reportable-needs';

type Gtag = (...args: unknown[]) => void;

/**
 * The page path Google Analytics is allowed to see: no query string and no #fragment.
 *
 * People type what they need into search (?q=...), and on this site that can be "domestic
 * violence" or "suicide". Those words must never reach Google, so only the path is reported.
 */
export function analyticsPath(url: string): string {
  const path = url.split(/[?#]/)[0] || '/';
  return path.startsWith('/') ? path : `/${path}`;
}

/**
 * The path as Google may see it. Page addresses on this site can name a sensitive need
 * (/category/domestic-violence-ipv) or a listing that implies one (a confidential safehouse), and
 * Google ties page views to a visitor ID. So:
 * - categories outside REPORTABLE_NEEDS become /category/other (same for county pages),
 * - every listing page becomes /resource.
 */
export function reportedPath(path: string): string {
  const category = /^\/category\/([^/]+)\/?$/.exec(path);
  if (category) return REPORTABLE_NEEDS.has(category[1]) ? path : '/category/other';
  const countyCategory = /^(\/ca-[a-z0-9-]+-county)\/([^/]+)\/?$/.exec(path);
  if (countyCategory) return REPORTABLE_NEEDS.has(countyCategory[2]) ? path : `${countyCategory[1]}/other`;
  if (path === '/resource' || path.startsWith('/resource/')) return '/resource';
  return path;
}

/** The kind of page, for event reports: never the page's own address. */
export function pageType(path: string): string {
  if (path === '/') return 'home';
  if (path.startsWith('/resource/')) return 'listing';
  if (path.startsWith('/category/')) return 'category';
  if (/^\/ca-[a-z0-9-]+-county(\/|$)/.test(path)) return 'county';
  if (path === '/find' || path.startsWith('/find/')) return 'search';
  if (path === '/blog' || path.startsWith('/blog/')) return 'blog';
  if (path === '/resources') return 'directory';
  return 'other';
}

/** A category slug as Google may see it: everyday needs by name, everything else as "other". */
export function reportedCategory(slug: string | null | undefined): string {
  return slug && REPORTABLE_NEEDS.has(slug) ? slug : 'other';
}

/** "0", "1-5" or "6+": how many results a search showed, without the exact count. */
export function resultBand(count: number): string {
  if (count <= 0) return '0';
  return count <= 5 ? '1-5' : '6+';
}

/** Where a listing serves: "both", one county's slug, "statewide" or "none". */
export function listingArea(r: { statewide?: boolean; counties?: { slug: string }[] }): string {
  if (r.statewide) return 'statewide';
  const slugs = (r.counties ?? []).map((c) => c.slug);
  if (slugs.length > 1) return 'both';
  return slugs[0] ?? 'none';
}

/** 988, 911, 741741 and other short codes: crisis lines, which are never reported to Google. */
export function isShortCode(phone: string | null | undefined): boolean {
  const digits = (phone ?? '').replace(/\D/g, '');
  return digits.length > 0 && digits.length <= 6;
}

/** Event names this site sends. Key events in GA4: resource_action, list_org_submit, contact_submit, donate_click. */
export type SiteEvent = 'resource_action' | 'list_org_submit' | 'contact_submit' | 'donate_click' | 'search_results';

/**
 * True when the browser asks not to be tracked (Do Not Track or Global Privacy Control). The
 * privacy policy promises Google Analytics doesn't load for these visitors.
 */
export function prefersNoTracking(nav: Navigator | undefined): boolean {
  if (!nav) return false;
  const gpc = (nav as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
  const win = typeof window === 'undefined' ? undefined : (window as Window & { doNotTrack?: string });
  const dnt = nav.doNotTrack === '1' || nav.doNotTrack === 'yes' || win?.doNotTrack === '1';
  return gpc || dnt;
}

/** Admin pages are staff-only and aren't counted. */
export function isTrackedPath(path: string): boolean {
  return path !== '/admin' && !path.startsWith('/admin/');
}

/**
 * Google Analytics 4 page views for the public site. Runs only in the browser, only on the live
 * domain, and sends page views itself (with the query string removed) instead of letting
 * Google read the address bar.
 */
@Injectable({ providedIn: 'root' })
export class SiteAnalytics {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly enabled =
    isPlatformBrowser(inject(PLATFORM_ID)) &&
    !!GA_MEASUREMENT_ID &&
    ANALYTICS_HOSTS.includes(this.document.defaultView?.location.hostname ?? '') &&
    !prefersNoTracking(this.document.defaultView?.navigator);

  private gtag: Gtag | null = null;
  private lastPath: string | null = null;

  start(): void {
    if (!this.enabled || this.gtag) return;
    try {
      const win = this.document.defaultView as Window & { dataLayer?: unknown[]; gtag?: Gtag };
      win.dataLayer = win.dataLayer || [];
      const gtag: Gtag = function () {
        // gtag.js expects the arguments object itself, not an array.
        // eslint-disable-next-line prefer-rest-params
        win.dataLayer!.push(arguments);
      };
      win.gtag = gtag;
      this.gtag = gtag;

      const origin = win.location.origin;
      const path = reportedPath(analyticsPath(win.location.pathname));
      gtag('js', new Date());
      gtag('config', GA_MEASUREMENT_ID, {
        send_page_view: false,
        page_location: origin + path,
        page_title: 'CARES Connects',
      });

      const script = this.document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID!)}`;
      this.document.head.appendChild(script);

      this.router.events
        .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
        .subscribe((e) => this.pageView(origin, analyticsPath(e.urlAfterRedirects)));
      // In case the first navigation finished before this ran.
      if (this.router.navigated) this.pageView(origin, analyticsPath(this.router.url));
    } catch {
      // Analytics is never worth breaking the site for.
    }
  }

  /**
   * Sends one event to Google Analytics, on the live site only, under the same rules as page views.
   * Every event carries the generalized page address and a generic title, so no listing name,
   * sensitive category or search words reach Google. Callers pass only counts, kinds and
   * reportable categories: never a listing's name, id or web address, or anything a visitor typed.
   * Crisis lines (988, 911) are never sent.
   */
  event(name: SiteEvent, params: Record<string, string | number> = {}): void {
    if (!this.gtag) return;
    try {
      const win = this.document.defaultView;
      const path = analyticsPath(this.router.url);
      this.gtag('event', name, {
        ...params,
        page_type: pageType(path),
        page_location: (win?.location.origin ?? '') + reportedPath(path),
        page_title: 'CARES Connects',
      });
    } catch {
      // Analytics is never worth breaking the site for.
    }
  }

  private pageView(origin: string, path: string): void {
    if (!this.gtag || path === this.lastPath || !isTrackedPath(path)) return;
    const reported = reportedPath(path);
    // Always a generic title. A page title can name a need ("Domestic Violence / IPV") or a listing,
    // and when the route changes Angular hasn't set the new title yet, so document.title here is
    // still the PREVIOUS page's: leaving a listing sent that listing's name with the next page view
    // (found Dec 20, 2026). Page addresses already say which page it was.
    const params: Record<string, string> = { page_location: origin + reported, page_title: 'CARES Connects' };
    if (this.lastPath) params['page_referrer'] = origin + reportedPath(this.lastPath);
    this.lastPath = path;
    this.gtag('event', 'page_view', params);
  }
}
