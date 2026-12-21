import { describe, expect, it } from 'vitest';
import { listingRedirect, resourceIdFromParam, resourceLink, resourceParam } from './slug';

describe('resourceParam', () => {
  it('puts the id in front of the name', () => {
    expect(resourceParam({ id: 12, name: 'Food & Shelter (Roseville)' })).toBe('12-food-and-shelter-roseville');
  });

  it('keeps listings with the same name distinct', () => {
    expect(resourceParam({ id: 1, name: 'Same Name' })).not.toBe(resourceParam({ id: 2, name: 'Same Name' }));
  });

  it('falls back to the id when the name has nothing to slug', () => {
    expect(resourceParam({ id: 7, name: '—' })).toBe('7');
  });
});

describe('resourceLink', () => {
  it('builds router commands', () => {
    expect(resourceLink({ id: 3, name: 'Abc' })).toEqual(['/resource', '3-abc']);
  });
});

describe('resourceIdFromParam', () => {
  it('reads current and older links', () => {
    expect(resourceIdFromParam('12-placer-food-bank')).toBe(12);
    expect(resourceIdFromParam('12')).toBe(12);
  });

  it('rejects anything that does not start with a whole id', () => {
    expect(resourceIdFromParam('abc')).toBeNaN();
    expect(resourceIdFromParam('12abc')).toBeNaN();
    expect(resourceIdFromParam('')).toBeNaN();
  });
});

describe('listingRedirect', () => {
  const listing = { id: 331, name: 'Sacramento County Behavioral Health Services Screening and Coordination (BHS-SAC)' };

  it('leaves the current address alone', () => {
    expect(listingRedirect('331-sacramento-county-behavioral-health-services-screening-and-coordination-bhs-sac', listing)).toBeNull();
  });

  it('sends an old name to the current address', () => {
    expect(listingRedirect('331-sacramento-county-behavioral-health-services-24-7-mental-health-access-and-crisis-line', listing)).toBe(
      '/resource/331-sacramento-county-behavioral-health-services-screening-and-coordination-bhs-sac',
    );
  });

  it('sends a bare id link to the current address', () => {
    expect(listingRedirect('331', listing)).toBe('/resource/331-sacramento-county-behavioral-health-services-screening-and-coordination-bhs-sac');
  });
});
