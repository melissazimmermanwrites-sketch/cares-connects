import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Seo } from '../../core/seo';
import { CONTACT_EMAIL } from '../site-content';

/**
 * Privacy policy. Every sentence states a fact about the site; change it whenever the site's data
 * handling changes (CalOPPA counts not following your own posted policy as a violation).
 * Source of truth for the wording: the "CARES Connects privacy policy" doc.
 */
@Component({
  selector: 'app-privacy',
  imports: [RouterLink],
  templateUrl: './privacy.html',
  styleUrl: './info-page.scss',
})
export class Privacy {
  readonly email = CONTACT_EMAIL;
  /** Set when the policy is published. */
  readonly effective = 'December 5, 2026';

  constructor() {
    inject(Seo).update({
      title: 'Privacy policy · CARES Connects',
      description: 'What caresconnects.org collects, why, and what CARES Connects does with it.',
      path: '/privacy',
    });
  }
}
