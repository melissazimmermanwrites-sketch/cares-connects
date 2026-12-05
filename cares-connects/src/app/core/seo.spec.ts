import { TestBed } from '@angular/core/testing';
import { Seo } from './seo';

describe('Seo robots tag', () => {
  const robots = () => document.head.querySelector('meta[name="robots"]')?.getAttribute('content');
  const page = { title: 'Find help', description: 'Search verified local programs.', path: '/find' };

  it('lets search engines index an ordinary page', () => {
    TestBed.inject(Seo).update(page);
    expect(robots()).toBe('index, follow');
  });

  it('hides a page and its links when noindex is set', () => {
    TestBed.inject(Seo).update({ ...page, noindex: true });
    expect(robots()).toBe('noindex, nofollow');
  });

  it('hides a page but keeps its links followable with follow', () => {
    TestBed.inject(Seo).update({ ...page, noindex: true, follow: true });
    expect(robots()).toBe('noindex, follow');
  });
});
