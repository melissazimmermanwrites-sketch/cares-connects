import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Seo } from '../../core/seo';
import { SiteAnalytics } from '../../core/site-analytics';
import { DONATION_OPTIONS } from '../site-content';

/** Copy from the old site's Donate page. Each amount opens a Stripe Payment Link; no payment runs through this site. */
@Component({
  selector: 'app-donate',
  imports: [RouterLink],
  templateUrl: './donate.html',
  styleUrl: './info-page.scss',
})
export class Donate {
  readonly options = DONATION_OPTIONS;
  private readonly analytics = inject(SiteAnalytics);

  /** Counts a tap on an amount (the gift itself happens on Stripe). */
  track(label: string): void {
    this.analytics.event('donate_click', { amount: label });
  }

  constructor() {
    inject(Seo).update({
      title: 'Donate · CARES Connects',
      description:
        'Donate to CARES, a California nonprofit. Your gift helps close the gap between available support services and the people who need them.',
      path: '/donate',
    });
  }
}
