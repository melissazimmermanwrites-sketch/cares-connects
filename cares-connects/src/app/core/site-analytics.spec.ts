import { prefersNoTracking, reportedPath, analyticsPath, isTrackedPath, pageType, reportedCategory, resultBand, listingArea, isShortCode } from './site-analytics';

describe('analyticsPath', () => {
  it('drops what people typed into search', () => {
    expect(analyticsPath('/find-help?q=domestic%20violence&county=placer')).toBe('/find-help');
  });

  it('drops fragments', () => {
    expect(analyticsPath('/about#team')).toBe('/about');
  });

  it('keeps plain paths', () => {
    expect(analyticsPath('/resources/42')).toBe('/resources/42');
    expect(analyticsPath('/')).toBe('/');
    expect(analyticsPath('?q=x')).toBe('/');
  });
});

describe('isTrackedPath', () => {
  it('skips admin pages', () => {
    expect(isTrackedPath('/admin')).toBe(false);
    expect(isTrackedPath('/admin/resources')).toBe(false);
    expect(isTrackedPath('/administration-help')).toBe(true);
    expect(isTrackedPath('/find-help')).toBe(true);
  });
});

describe('reportedPath', () => {
  it('keeps everyday categories', () => {
    expect(reportedPath('/category/food')).toBe('/category/food');
    expect(reportedPath('/ca-placer-county/food')).toBe('/ca-placer-county/food');
  });

  it('hides sensitive categories', () => {
    expect(reportedPath('/category/domestic-violence-ipv')).toBe('/category/other');
    expect(reportedPath('/category/suicide-prevention')).toBe('/category/other');
    expect(reportedPath('/ca-sacramento-county/immigration')).toBe('/ca-sacramento-county/other');
  });

  it('never names a listing', () => {
    expect(reportedPath('/resource/978-weave-inc-dv-safehouse')).toBe('/resource');
  });

  it('leaves other pages alone', () => {
    expect(reportedPath('/ca-placer-county')).toBe('/ca-placer-county');
    expect(reportedPath('/blog/some-post')).toBe('/blog/some-post');
  });
});

describe('prefersNoTracking', () => {
  it('honors Do Not Track and Global Privacy Control', () => {
    expect(prefersNoTracking({ doNotTrack: '1' } as Navigator)).toBe(true);
    expect(prefersNoTracking({ globalPrivacyControl: true } as unknown as Navigator)).toBe(true);
  });

  it('allows analytics otherwise', () => {
    expect(prefersNoTracking({ doNotTrack: null } as unknown as Navigator)).toBe(false);
    expect(prefersNoTracking(undefined)).toBe(false);
  });
});

describe('event details', () => {
  it('names the kind of page, never its address', () => {
    expect(pageType('/')).toBe('home');
    expect(pageType('/resource/12-placer-food-bank')).toBe('listing');
    expect(pageType('/category/food')).toBe('category');
    expect(pageType('/ca-placer-county')).toBe('county');
    expect(pageType('/ca-sacramento-county/food')).toBe('county');
    expect(pageType('/find')).toBe('search');
    expect(pageType('/blog/help-paying-smud-pge-bills')).toBe('blog');
    expect(pageType('/about')).toBe('other');
  });

  it('reports sensitive categories as other', () => {
    expect(reportedCategory('food')).toBe('food');
    expect(reportedCategory('domestic-violence-ipv')).toBe('other');
    expect(reportedCategory('crisis-help-lines')).toBe('other');
    expect(reportedCategory(undefined)).toBe('other');
  });

  it('spots crisis short codes', () => {
    expect(isShortCode('988')).toBe(true);
    expect(isShortCode('911')).toBe(true);
    expect(isShortCode('Text 741741')).toBe(true);
    expect(isShortCode('(916) 555-0100')).toBe(false);
    expect(isShortCode(null)).toBe(false);
  });

  it('bands result counts', () => {
    expect(resultBand(0)).toBe('0');
    expect(resultBand(5)).toBe('1-5');
    expect(resultBand(6)).toBe('6+');
  });

  it('names where a listing serves', () => {
    expect(listingArea({ statewide: true, counties: [] })).toBe('statewide');
    expect(listingArea({ counties: [{ slug: 'placer' }, { slug: 'sacramento' }] })).toBe('both');
    expect(listingArea({ counties: [{ slug: 'placer' }] })).toBe('placer');
    expect(listingArea({ counties: [] })).toBe('none');
  });
});
