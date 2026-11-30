import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { ANALYTICS_HOSTS, GA_MEASUREMENT_ID } from '../public/site-content';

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
    ANALYTICS_HOSTS.includes(this.document.defaultView?.location.hostname ?? '');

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
      const path = analyticsPath(win.location.pathname);
      gtag('js', new Date());
      gtag('config', GA_MEASUREMENT_ID, {
        send_page_view: false,
        page_location: origin + path,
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
    const params: Record<string, string> = { page_location: origin + path, page_title: this.document.title };
    if (this.lastPath) params['page_referrer'] = origin + this.lastPath;
    this.lastPath = path;
    this.gtag('event', 'page_view', params);
  }
}
