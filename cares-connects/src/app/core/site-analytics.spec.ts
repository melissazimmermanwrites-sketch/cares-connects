import { reportedPath, analyticsPath, isTrackedPath } from './site-analytics';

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
