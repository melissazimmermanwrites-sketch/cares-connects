import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, input, numberAttribute } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router } from '@angular/router';
import type { NeedRow } from '../../../shared/needs-report';
import { Api } from '../../core/api';

const COVERAGE_ORDER: Record<NeedRow['coverage'], number> = { 'not met': 0, thin: 1, met: 2, 'no data': 3 };

/**
 * Needs and gaps: what people search for in each county, whether they find it, and where help
 * exists but is thin. Built on anonymous search records (no person, IP or ID).
 */
@Component({
  selector: 'app-needs',
  imports: [DecimalPipe, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './needs.html',
  styleUrl: './needs.scss',
})
export class Needs {
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  readonly days = input(30, { transform: (v: unknown) => numberAttribute(v, 30) });
  readonly ranges = [7, 30, 90, 365];

  readonly report = rxResource({ params: () => this.days(), stream: ({ params }) => this.api.needsReport(params) });
  readonly data = computed(() => (this.report.hasValue() ? this.report.value() : null));

  /** Gaps first (not met, then thin), then by visits. */
  readonly rows = computed(() =>
    [...(this.data()?.needs ?? [])].sort(
      (a, b) => COVERAGE_ORDER[a.coverage] - COVERAGE_ORDER[b.coverage] || b.visits - a.visits,
    ),
  );
  /** Gaps first, then by visits. */
  readonly searchRows = computed(() =>
    [...(this.data()?.bySearch ?? [])].sort(
      (a, b) => COVERAGE_ORDER[a.coverage] - COVERAGE_ORDER[b.coverage] || b.visits - a.visits,
    ),
  );
  readonly maxVisits = computed(() => Math.max(1, ...this.rows().map((r) => r.visits)));
  readonly csvHref = computed(() => `/api/admin/needs.csv?days=${this.days()}`);

  setDays(days: number): void {
    this.router.navigate([], { queryParams: { days: days === 30 ? null : days } });
  }

  percent(part: number, whole: number): number {
    return whole ? Math.round((part / whole) * 100) : 0;
  }

  countyName(slug: string | null): string {
    if (!slug) return 'No county';
    return slug.charAt(0).toUpperCase() + slug.slice(1);
  }
}
