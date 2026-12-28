import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { Api } from '../../core/api';

/** Links to blog guides on the page's topic. Shows nothing when no guide fits. */
@Component({
  selector: 'app-related-guides',
  imports: [RouterLink],
  template: `
    @if (list().length) {
      <section class="guides" aria-labelledby="guides-title">
        <h2 id="guides-title">Related guides</h2>
        <ul>
          @for (g of list(); track g.slug) {
            <li><a [routerLink]="['/blog', g.slug]">{{ g.title }}</a></li>
          }
        </ul>
      </section>
    }
  `,
  styles: `
    .guides {
      margin: 24px 0;
      padding: 16px 20px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 16px;
      background: var(--mat-sys-surface);
    }
    h2 {
      margin: 0 0 8px;
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    a {
      display: inline-block;
      padding: 8px 0;
      font-weight: 600;
    }
  `,
})
export class RelatedGuides {
  private readonly api = inject(Api);

  readonly resource = input<number>();
  readonly categories = input<string[]>([]);
  readonly counties = input<string[]>([]);

  private readonly guides = rxResource({
    // A string, so an equal list in a new array doesn't fetch again.
    params: () => JSON.stringify({ resource: this.resource(), category: this.categories().join('|'), county: this.counties().join('|') }),
    // Extra links only: a failure here never affects the page.
    stream: ({ params }) => this.api.relatedGuides(JSON.parse(params)).pipe(catchError(() => of([]))),
  });
  protected readonly list = computed(() => (this.guides.hasValue() ? this.guides.value() : []));
}
