import { analyticsPath, isTrackedPath } from './site-analytics';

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
