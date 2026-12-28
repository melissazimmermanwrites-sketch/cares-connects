import { Component, computed, effect, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { Api } from '../../core/api';
import { breadcrumbJsonLd, Seo } from '../../core/seo';
import { countyCategoryContent } from '../../../shared/county-category-content';
import { countyHub, hubFromSegment } from '../../../shared/county-hubs';
import { resourceParam } from '../../../shared/slug';
import { CATEGORY_ICONS } from '../find-help/find-help';
import { ResourceCard } from '../resource-card/resource-card';
import { RelatedGuides } from '../related-guides/related-guides';
import { SITE_URL } from '../site-content';

/** Categories where someone may be in danger: 911 and 988 go above the listings. */
const CRISIS_ADJACENT = new Set([
  'crisis-help-lines',
  'suicide-prevention',
  'mental-health',
  'domestic-violence-ipv',
  'substance-abuse-and-recovery',
  'human-trafficking',
]);

/** Fewer verified listings than this and the page stays out of search results. */
export const MIN_VERIFIED_FOR_INDEX = 3;

/** Cut a sentence run to a meta description length on a word boundary. */
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

/** One category in one county, e.g. /ca-placer-county/food. */
@Component({
  selector: 'app-county-category',
  imports: [RelatedGuides, RouterLink, MatIconModule, MatProgressBarModule, ResourceCard],
  templateUrl: './county-category.html',
  styleUrl: './county-category.scss',
})
export class CountyCategory {
  private readonly api = inject(Api);
  private readonly seo = inject(Seo);

  /** "ca-placer-county" and "food", set by the route matcher. */
  readonly hubSegment = input.required<string>();
  readonly categorySlug = input.required<string>();

  readonly hub = computed(() => hubFromSegment(this.hubSegment()));
  readonly other = computed(() => {
    const h = this.hub();
    return h ? countyHub(h.other) : undefined;
  });

  readonly categories = rxResource({ stream: () => this.api.categories() });
  readonly category = computed(() => this.categories.value()?.find((c) => c.slug === this.categorySlug()));
  readonly notFound = computed(() => this.categories.hasValue() && !this.category());

  readonly listings = rxResource({
    params: () => {
      const h = this.hub();
      return h ? { category: this.categorySlug(), county: h.slug } : undefined;
    },
    stream: ({ params }) => (params ? this.api.resources(params) : of([])),
  });
  readonly list = computed(() => (this.listings.hasValue() ? (this.listings.value() ?? []) : []));
  readonly verifiedCount = computed(() => this.list().filter((r) => r.verificationStatus === 'verified').length);

  /** Written copy for this page; pages without it stay out of search results. */
  readonly content = computed(() => {
    const h = this.hub();
    return h ? countyCategoryContent(h.slug, this.categorySlug()) : undefined;
  });
  readonly published = computed(() => this.content()?.published === true);

  readonly icon = computed(() => CATEGORY_ICONS[this.categorySlug()] ?? 'category');
  readonly crisis = computed(() => CRISIS_ADJACENT.has(this.categorySlug()));
  /** "Roseville, Rocklin, Lincoln" for titles and the summary line. */
  readonly topCities = computed(() => (this.hub()?.cities ?? []).slice(0, 3).join(', '));

  constructor() {
    effect(() => {
      const h = this.hub();
      const c = this.category();
      if (!h || !c) return;
      const county = `${h.name} County`;
      const path = `${h.path}/${c.slug}`;
      const loaded = this.listings.hasValue();
      const verified = this.verifiedCount();
      const content = this.content();
      this.seo.update({
        title: `${content?.title ?? `${c.name} in ${county}: ${this.topCities()}`} · CARES Connects`,
        description: content
          ? clip(content.answer[0], 158)
          : loaded
            ? `${verified} verified ${c.name.toLowerCase()} programs serving ${county}, California, with phone numbers, websites and directions.`
            : `Verified ${c.name.toLowerCase()} programs serving ${county}, California.`,
        path,
        // Only written, published pages with enough verified listings go to search engines.
        noindex: !this.published() || (loaded && verified < MIN_VERIFIED_FOR_INDEX),
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'CollectionPage',
              name: `${c.name} in ${county}`,
              url: SITE_URL + path,
              about: { '@type': 'AdministrativeArea', name: `${county}, California` },
              ...(loaded && this.list().length
                ? {
                    mainEntity: {
                      '@type': 'ItemList',
                      numberOfItems: this.list().length,
                      itemListElement: this.list().map((r, i) => ({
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
              { name: county, path: h.path },
              { name: c.name, path },
            ]),
          ],
        },
      });
    });
  }
}
