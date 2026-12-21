import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { PublicResource } from '../../shared/api-types';
import { ANALYTICS_HOSTS, SEARCH_LOGGING } from '../public/site-content';
import { resultBand, SiteAnalytics } from './site-analytics';

/** Kept in this browser tab only, and gone when the tab closes. Never sent as an ID. */
const VISIT_NEEDS_KEY = 'cc-visit-needs';

export interface SearchLogEvent {
  q: string | null;
  county: string | null;
  category: string | null;
  results: PublicResource[];
  source: 'search' | 'chat' | 'category';
}

/** The category slugs of the top results, most common first. */
export function topCategories(results: PublicResource[], take = 10): string[] {
  const counts = new Map<string, number>();
  for (const r of results.slice(0, take)) {
    for (const c of r.categories ?? []) counts.set(c.slug, (counts.get(c.slug) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([slug]) => slug).slice(0, 5);
}

/**
 * Sends anonymous search records for the Needs and gaps dashboard: what was searched, in which
 * county, how many results, and whether a result was called, visited or mapped. Only on the live
 * site, only when SEARCH_LOGGING is on, and never anything that identifies the person.
 */
@Injectable({ providedIn: 'root' })
export class SearchLog {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly analytics = inject(SiteAnalytics);
  private readonly enabled =
    SEARCH_LOGGING &&
    isPlatformBrowser(inject(PLATFORM_ID)) &&
    ANALYTICS_HOSTS.includes(this.document.defaultView?.location.hostname ?? '');

  /** The last logged search, so taps on its results can be counted. */
  private currentEventId: number | null = null;
  private lastKey = '';

  async logSearch(e: SearchLogEvent): Promise<void> {
    const key = JSON.stringify([e.q, e.county, e.category, e.source]);
    if (key === this.lastKey) return; // the same results shown again (back button, re-render)
    this.lastKey = key;
    // Google Analytics gets only how many results showed (as a range), where and from what: never the words.
    this.analytics.event('search_results', { result_band: resultBand(e.results.length), source: e.source, county: e.county ?? 'any' });
    if (!this.enabled) return;
    try {
      const res = await firstValueFrom(
        this.http.post<{ id: number | null; needs: string[] }>('/api/events/search', {
          q: e.q,
          county: e.county,
          category: e.category,
          topCategories: topCategories(e.results),
          resultCount: e.results.length,
          // Only results that truly answer the search count: every word matched, or the category a
          // described situation points to. Closest matches and related listings don't.
          matchedCount: e.results.filter((r) => r.match === undefined || r.match === 'words' || r.match === 'need').length,
          priorNeeds: this.visitNeeds(),
          source: e.source,
        }),
      );
      this.currentEventId = res.id;
      this.rememberNeeds(res.needs);
    } catch {
      // Logging is never worth breaking search for.
    }
  }

  trackAction(action: 'call' | 'website' | 'directions', resourceId: number): void {
    if (!this.enabled || !this.currentEventId) return;
    const body = JSON.stringify({ eventId: this.currentEventId, action, resourceId });
    // sendBeacon survives the page changing (a phone call or a new tab opening).
    const nav = this.document.defaultView?.navigator;
    if (nav?.sendBeacon) nav.sendBeacon('/api/events/action', new Blob([body], { type: 'application/json' }));
  }

  private visitNeeds(): string[] {
    try {
      return JSON.parse(this.document.defaultView?.sessionStorage.getItem(VISIT_NEEDS_KEY) ?? '[]') as string[];
    } catch {
      return [];
    }
  }

  private rememberNeeds(needs: string[]): void {
    try {
      const all = [...new Set([...this.visitNeeds(), ...needs])].slice(-50);
      this.document.defaultView?.sessionStorage.setItem(VISIT_NEEDS_KEY, JSON.stringify(all));
    } catch {
      // Private browsing can refuse storage; repeats just won't be flagged.
    }
  }
}
