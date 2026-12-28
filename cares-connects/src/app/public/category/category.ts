import { Component, computed, effect, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { SearchLog } from '../../core/search-log';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { breadcrumbJsonLd, Seo } from '../../core/seo';
import { resourceParam } from '../../../shared/slug';
import { RelatedGuides } from '../related-guides/related-guides';
import { SITE_URL } from '../site-content';
import { CountyFilter } from '../county-filter';
import { ResourceCard } from '../resource-card/resource-card';

@Component({
  selector: 'app-category',
  imports: [RelatedGuides, RouterLink, MatButtonModule, MatIconModule, MatProgressBarModule, CountyFilter, ResourceCard],
  templateUrl: './category.html',
  styleUrl: './category.scss',
})
export class CategoryPage {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  private readonly seo = inject(Seo);

  readonly slug = input.required<string>();
  readonly county = input<string>('');

  readonly categories = rxResource({ stream: () => this.api.categories() });
  readonly category = computed(() => this.categories.value()?.find((c) => c.slug === this.slug()));
  readonly resources = rxResource({
    params: () => ({ category: this.slug(), county: this.county() ?? '' }),
    stream: ({ params }) => this.api.resources(params),
  });

  private readonly searchLog = inject(SearchLog);

  constructor() {
    // Anonymous record of a category browse for the Needs and gaps dashboard (off until enabled).
    effect(() => {
      if (!this.resources.hasValue()) return;
      const results = this.resources.value() ?? [];
      void this.searchLog.logSearch({ q: null, county: this.county() || null, category: this.slug(), results, source: 'category' });
    });
    effect(() => {
      const c = this.category();
      if (!c) return;
      // Only the both-county view is described to search engines; ?county= is a filter on the same page.
      const listings = !this.county() && this.resources.hasValue() ? (this.resources.value() ?? []) : [];
      const path = `/category/${c.slug}`;
      this.seo.update({
        title: `${c.name} in Placer & Sacramento · CARES Connects`,
        description:
          c.description ??
          `${c.resourceCount} verified ${c.name.toLowerCase()} programs in Placer and Sacramento Counties, with phone numbers, websites and directions.`,
        path,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'CollectionPage',
              name: `${c.name} in Placer and Sacramento Counties`,
              url: SITE_URL + path,
              ...(listings.length
                ? {
                    mainEntity: {
                      '@type': 'ItemList',
                      numberOfItems: listings.length,
                      itemListElement: listings.map((r, i) => ({
                        '@type': 'ListItem',
                        position: i + 1,
                        name: r.name,
                        url: `${SITE_URL}/resource/${resourceParam(r)}`,
                      })),
                    },
                  }
                : {}),
            },
            breadcrumbJsonLd([
              { name: 'Home', path: '/' },
              { name: c.name, path },
            ]),
          ],
        },
      });
    });
  }

  setCounty(county: string): void {
    this.router.navigate([], { queryParams: { county: county || null }, replaceUrl: true });
  }
}
