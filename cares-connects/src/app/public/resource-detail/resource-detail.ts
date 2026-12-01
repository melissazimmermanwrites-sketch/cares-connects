import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, RESPONSE_INIT } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { breadcrumbJsonLd, Seo } from '../../core/seo';
import { type GoneListing, serviceAreaLabel } from '../../../shared/api-types';
import { countyHub } from '../../../shared/county-hubs';
import { resourceIdFromParam, resourceParam } from '../../../shared/slug';
import { mapsUrl, telHref } from '../contact-links';
import { SITE_URL } from '../site-content';

@Component({
  selector: 'app-resource-detail',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './resource-detail.html',
  styleUrl: './resource-detail.scss',
})
export class ResourceDetail {
  private readonly api = inject(Api);
  private readonly seo = inject(Seo);
  private readonly router = inject(Router);
  private readonly response = inject(RESPONSE_INIT, { optional: true });

  readonly id = input.required<string>();

  readonly resource = rxResource({ params: () => resourceIdFromParam(this.id()), stream: ({ params }) => this.api.resource(params) });
  /** The listing once loaded. value() throws while the resource is in its error state, so check first. */
  private readonly listing = computed(() => (this.resource.hasValue() ? this.resource.value() : undefined));
  readonly tel = computed(() => telHref(this.listing()?.phone ?? null));
  readonly map = computed(() => mapsUrl(this.listing()?.address ?? null));
  /** What the API said about a listing that's no longer on the site. */
  readonly gone = computed((): GoneListing => {
    const err = this.resource.error();
    return err instanceof HttpErrorResponse && err.error && typeof err.error === 'object' ? (err.error as GoneListing) : { error: 'Not found' };
  });
  /** Where to send someone instead: the listing's categories, in its county when it had one. */
  readonly alternatives = computed(() => {
    const g = this.gone().gone;
    if (!g) return [];
    const county = g.counties.length === 1 ? g.counties[0] : undefined;
    return g.categories.slice(0, 3).map((c) => ({
      label: county ? `${c.name} in ${county.name} County` : c.name,
      path: `/category/${c.slug}`,
      query: county ? { county: county.slug } : {},
    }));
  });
  /** County hub pages for the counties the listing served. */
  readonly hubs = computed(() => (this.gone().gone?.counties ?? []).flatMap((c) => countyHub(c.slug) ?? []));
  readonly area = computed(() => {
    const r = this.listing();
    return r ? serviceAreaLabel(r) : '';
  });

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
        title: `${r.name} · CARES Connects`,
        description: r.services ?? r.mission ?? `${r.name}, listed in the CARES Connects directory.`,
        path: `/resource/${resourceParam(r)}`,
        type: 'article',
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Organization',
              name: r.name,
              url: r.website ?? undefined,
              telephone: r.phone ?? undefined,
              address: r.address ?? undefined,
              description: r.mission ?? undefined,
              areaServed: r.statewide ? 'California' : r.counties.map((c) => `${c.name} County, California`),
            },
            {
              '@type': 'WebPage',
              url: `${SITE_URL}/resource/${resourceParam(r)}`,
              name: r.name,
              // When the listing was last verified (or, failing that, last changed): a freshness signal.
              dateModified: (r.verifiedAt ?? r.updatedAt).slice(0, 10),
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
