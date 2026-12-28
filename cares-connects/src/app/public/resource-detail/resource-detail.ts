import { HttpErrorResponse } from '@angular/common/http';
import { listingTitle, postalAddress } from '../../../shared/listing-seo';
import { Component, computed, effect, inject, input, RESPONSE_INIT } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { breadcrumbJsonLd, Seo } from '../../core/seo';
import { isShortCode, listingArea, reportedCategory, SiteAnalytics } from '../../core/site-analytics';
import { type GoneListing, serviceAreaLabel } from '../../../shared/api-types';
import { countyHub } from '../../../shared/county-hubs';
import { resourceIdFromParam, resourceParam } from '../../../shared/slug';
import { mapsUrl, telHref } from '../contact-links';
import { RelatedGuides } from '../related-guides/related-guides';
import { SITE_URL } from '../site-content';

@Component({
  selector: 'app-resource-detail',
  imports: [RelatedGuides, RouterLink, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './resource-detail.html',
  styleUrl: './resource-detail.scss',
})
export class ResourceDetail {
  private readonly api = inject(Api);
  private readonly seo = inject(Seo);
  private readonly router = inject(Router);
  private readonly response = inject(RESPONSE_INIT, { optional: true });
  private readonly analytics = inject(SiteAnalytics);

  readonly id = input.required<string>();

  readonly resource = rxResource({ params: () => resourceIdFromParam(this.id()), stream: ({ params }) => this.api.resource(params) });
  /** The listing once loaded. value() throws while the resource is in its error state, so check first. */
  private readonly listing = computed(() => (this.resource.hasValue() ? this.resource.value() : undefined));
  readonly tel = computed(() => telHref(this.listing()?.phone ?? null));
  /** "December 2026": the month a verified listing was last checked (Melissa, Dec 5, 2026: show it). */
  readonly verifiedMonth = computed(() => verifiedMonthLabel(this.listing()?.verifiedAt ?? null));
  readonly map = computed(() => mapsUrl(this.listing()?.address ?? null));
  /** What the API said about a listing that's no longer on the site. */
  readonly gone = computed((): GoneListing => {
    const err = this.resource.error();
    return err instanceof HttpErrorResponse && err.error && typeof err.error === 'object' ? (err.error as GoneListing) : { error: 'Not found' };
  });
  /** County hub pages for the counties the listing served. */
  readonly hubs = computed(() => (this.gone().gone?.counties ?? []).flatMap((c) => countyHub(c.slug) ?? []));
  /** For the related guides. */
  readonly categoryNames = computed(() => (this.listing()?.categories ?? []).map((c) => c.name));
  readonly countySlugs = computed(() => (this.listing()?.counties ?? []).map((c) => c.slug));
  readonly area = computed(() => {
    const r = this.listing();
    return r ? serviceAreaLabel(r) : '';
  });

  /** Counts a call, website or directions tap on this page in Google Analytics (kind and category only). */
  track(action: 'call' | 'website' | 'directions'): void {
    const r = this.listing();
    if (!r) return;
    if (action === 'call' && isShortCode(r.phone)) return;
    this.analytics.event('resource_action', { action, category: reportedCategory(r.categories[0]?.slug), area: listingArea(r) });
  }

  /** A tag searches the directory for that word. */
  searchTag(tag: string): void {
    void this.router.navigate(['/find'], { queryParams: { q: tag } });
  }

  constructor() {
    effect(() => {
      if (this.resource.error()) {
        // Merged into another listing: show that one. (The server already answers old addresses
        // with a 301; this covers links followed inside the app.)
        const moved = this.gone().movedTo;
        if (moved) {
          void this.router.navigate(['/resource', resourceParam(moved)], { replaceUrl: true });
          return;
        }
        // A real 404 during server rendering, so search engines drop the old address, while the
        // page itself points people to similar help.
        if (this.response) this.response.status = 404;
        this.seo.update({
          title: 'Listing no longer in our directory · CARES Connects',
          description: 'This listing is no longer in the CARES Connects directory.',
          path: '/resources',
          noindex: true,
        });
        return;
      }
      const r = this.listing();
      if (!r) return;
      this.seo.update({
        title: listingTitle(r.name, r.categories[0]?.name),
        description: r.services ?? r.mission ?? `${r.name}, listed in the CARES Connects directory.`,
        path: `/resource/${resourceParam(r)}`,
        type: 'article',
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
                      // Registered nonprofits are NGOs; government programs stay Organization.
              '@type': r.nonprofit ? 'NGO' : 'Organization',
              name: r.name,
              url: r.website ?? undefined,
              telephone: r.phone ?? undefined,
              address: postalAddress(r.address),
              description: r.mission ?? undefined,
              areaServed: r.statewide ? 'California' : r.counties.map((c) => `${c.name} County, California`),
            },
            {
              '@type': 'WebPage',
              url: `${SITE_URL}/resource/${resourceParam(r)}`,
              name: r.name,
              // When the listing was last verified or changed, whichever is later: a freshness signal.
              dateModified: (r.verifiedAt && r.verifiedAt > r.updatedAt ? r.verifiedAt : r.updatedAt).slice(0, 10),
            },
            breadcrumbJsonLd([
              { name: 'Home', path: '/' },
              ...(r.categories[0] ? [{ name: r.categories[0].name, path: `/category/${r.categories[0].slug}` }] : []),
              { name: r.name, path: `/resource/${resourceParam(r)}` },
            ]),
          ],
        },
      });
    });
  }
}

/** "December 2026" for an ISO date, in California time; null when there's no date. */
export function verifiedMonthLabel(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'America/Los_Angeles' }).format(d);
}
