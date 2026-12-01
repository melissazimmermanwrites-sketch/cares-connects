import { COUNTY_HUBS, hubFromSegment } from './county-hubs';

describe('hubFromSegment', () => {
  it('finds the hub from its address', () => {
    expect(hubFromSegment('ca-placer-county')?.slug).toBe('placer');
    expect(hubFromSegment('ca-sacramento-county')?.slug).toBe('sacramento');
  });

  it('ignores other pages and counties without a hub', () => {
    expect(hubFromSegment('placer-county')).toBeUndefined();
    expect(hubFromSegment('ca-yolo-county')).toBeUndefined();
    expect(hubFromSegment('about')).toBeUndefined();
  });

  it('every hub links to a hub that exists', () => {
    for (const h of COUNTY_HUBS) expect(COUNTY_HUBS.some((o) => o.slug === h.other)).toBe(true);
  });
});
