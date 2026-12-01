import { Component, computed, effect, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { Api } from '../../core/api';
import { breadcrumbJsonLd, Seo } from '../../core/seo';
import { countyHub, hubFromSegment } from '../../../shared/county-hubs';
import { resourceLink } from '../../../shared/slug';
import { CATEGORY_ICONS } from '../find-help/find-help';
import { SITE_URL } from '../site-content';

/** Icon circle colours, in the order the home page uses them, repeated down the grid. */
const TILE_COLORS = ['navy', 'blue', 'orange', 'green', 'yellow', 'sky'];

/** A county's landing page, e.g. /ca-placer-county: crisis lines, 211, and every category with its count. */
@Component({
  selector: 'app-county-hub',
  imports: [RouterLink, MatIconModule, MatProgressBarModule],
  templateUrl: './county-hub.html',
  styleUrl: './county-hub.scss',
})
export class CountyHub {
  private readonly api = inject(Api);
  private readonly seo = inject(Seo);

  /** The page address, e.g. "ca-placer-county" (set by the route matcher). */
  readonly hubSegment = input.required<string>();

  readonly hub = computed(() => hubFromSegment(this.hubSegment()));
  readonly other = computed(() => {
    const h = this.hub();
    return h ? countyHub(h.other) : undefined;
  });

  readonly summary = rxResource({
    params: () => this.hub()?.slug,
    stream: ({ params }) => (params ? this.api.countyHub(params) : of(null)),
  });
  readonly data = computed(() => (this.summary.hasValue() ? this.summary.value() : null));

  /** This county's 211 listing, shown as the first call to make. */
  readonly twoOneOne = rxResource({
    params: () => this.hub()?.slug,
    stream: ({ params }) => (params ? this.api.resources({ q: '211', county: params }) : of([])),
  });
  readonly twoOneOneListing = computed(() => {
    const list = this.twoOneOne.hasValue() ? (this.twoOneOne.value() ?? []) : [];
    return list.find((r) => r.name.startsWith('211')) ?? null;
  });

  readonly tiles = computed(() =>
    (this.data()?.categories ?? []).map((c, i) => ({
      ...c,
      icon: CATEGORY_ICONS[c.slug] ?? 'category',
      color: TILE_COLORS.at(i % TILE_COLORS.length),
    })),
  );

  /** "Roseville, Rocklin, Lincoln, Auburn, Loomis and Colfax". */
  readonly cityList = computed(() => {
    const cities = this.hub()?.cities ?? [];
    return cities.length > 1 ? `${cities.slice(0, -1).join(', ')} and ${cities.at(-1)}` : (cities[0] ?? '');
  });

  readonly resourceLink = resourceLink;

  constructor() {
    effect(() => {
      const h = this.hub();
      if (!h) return;
      const d = this.data();
      const name = `${h.name} County`;
      const top = h.cities.slice(0, 3).join(', ');
      this.seo.update({
        title: `Find help in ${name}: ${top} · CARES Connects`,
        description: d
          ? `${d.total} verified programs across ${d.categories.length} categories in ${name}, California: food, housing, health, crisis support and more, with phone numbers and directions.`
          : `Verified local programs in ${name}, California: food, housing, health, crisis support and more.`,
        path: h.path,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'CollectionPage',
              name: `Find help in ${name}`,
              url: SITE_URL + h.path,
              about: { '@type': 'AdministrativeArea', name: `${name}, California` },
              ...(d
                ? {
                    mainEntity: {
                      '@type': 'ItemList',
                      numberOfItems: d.categories.length,
                      itemListElement: d.categories.map((c, i) => ({
                        '@type': 'ListItem',
                        position: i + 1,
                        name: `${c.name} in ${name}`,
                        url: `${SITE_URL}/category/${c.slug}?county=${h.slug}`,
                      })),
                    },
                  }
                : {}),
            },
            breadcrumbJsonLd([
              { name: 'Home', path: '/' },
              { name, path: h.path },
            ]),
          ],
        },
      });
    });
  }
}
