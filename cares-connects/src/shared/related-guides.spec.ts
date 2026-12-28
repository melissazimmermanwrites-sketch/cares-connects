import { guideCounties, linkedListings, relatedGuides, type GuideCandidate } from './related-guides';

const guide = (slug: string, title: string, categories: string[], links: number[] = []): GuideCandidate => ({
  slug, title, description: '', categories, links,
});
const ihss = guide('ihss', 'IHSS in Placer and Sacramento', ['In-home Help'], [281, 335]);
const rent = guide('rent', 'Help paying rent in Sacramento County', ['Shelter & Housing'], [202]);
const bills = guide('bills', 'Help with SMUD and PG&E bills', ['Financial Aid']);
const all = [rent, ihss, bills];

describe('related guides', () => {
  it('reads listing ids from short, named and full links, once each', () => {
    expect(linkedListings('[a](/resource/12) [b](/resource/12-x) [c](https://caresconnects.org/resource/9-y) [d](/blog/3)')).toEqual([12, 9]);
  });

  it('puts a guide that links to the listing first', () => {
    const ctx = { resource: 202, categories: ['In-home Help'], counties: ['sacramento'] };
    expect(relatedGuides(all, ctx).map((g) => g.slug)).toEqual(['rent', 'ihss']);
  });

  it('keeps a one-county guide off the other county', () => {
    expect(guideCounties(bills)).toEqual(['placer', 'sacramento']);
    expect(relatedGuides(all, { categories: ['shelter & housing'], counties: ['placer'] })).toEqual([]);
    expect(relatedGuides(all, { categories: [], counties: ['placer'] }).map((g) => g.slug)).toEqual(['ihss', 'bills']);
  });

  it('shows nothing for a listing with no matching guide', () => {
    expect(relatedGuides(all, { resource: 5, categories: ['Legal'], counties: [] })).toEqual([]);
    expect(relatedGuides(all, { resource: 5, categories: [], counties: [] })).toEqual([]);
  });
});
