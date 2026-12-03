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

  private pageView(origin: string, path: string): void {
    if (!this.gtag || path === this.lastPath || !isTrackedPath(path)) return;
    const reported = reportedPath(path);
    // A page title names the need too ("Domestic Violence / IPV"), so generalized pages get a
    // generic one.
    const title = reported === path ? this.document.title : 'CARES Connects';
    const params: Record<string, string> = { page_location: origin + reported, page_title: title };
    if (this.lastPath) params['page_referrer'] = origin + reportedPath(this.lastPath);
    this.lastPath = path;
    this.gtag('event', 'page_view', params);
  }
}
