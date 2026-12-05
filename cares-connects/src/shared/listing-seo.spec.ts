import { describe, expect, it } from 'vitest';
import { clip, listingTitle, postalAddress, TITLE_MAX } from './listing-seo';

describe('listingTitle', () => {
  it('names the organization and its main category', () => {
    expect(listingTitle('Placer Food Bank', 'Food')).toBe(
      'Placer Food Bank: Food · CARES Connects',
    );
  });
  it('tells apart two programs of one organization', () => {
    const a = listingTitle("Saint John's Program for Real Change", 'Parenting Resources');
    const b = listingTitle("Saint John's Program for Real Change", 'Substance Abuse & Recovery');
    expect(a).not.toBe(b);
  });
  it('stays within the limit for long names', () => {
    const t = listingTitle(
      'Placer County Health and Human Services (Adult System of Care, Crisis Services and Suicide Prevention Resources)',
      'Crisis Help Lines',
    );
    expect(t.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(t.endsWith(': Crisis Help Lines')).toBe(true);
  });
  it('works without a category', () => {
    expect(listingTitle('WEAVE, Inc.')).toBe('WEAVE, Inc. · CARES Connects');
  });
  it('keeps the program so two programs of one long-named organization differ', () => {
    // These collided as "Placer County Health and Human Services…: Medical and Dental Health".
    const a = listingTitle('Placer County Health and Human Services (Adult System of Care)', 'Medical and Dental Health');
    const b = listingTitle('Placer County Health and Human Services (Public Health Division)', 'Medical and Dental Health');
    expect(a).not.toBe(b);
    expect(a).toContain('Adult System of Care');
    expect(b).toContain('Public Health Division');
    expect(a.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(b.length).toBeLessThanOrEqual(TITLE_MAX);
  });
  it('shortens only the organization when the program and category both fit', () => {
    const t = listingTitle(
      'Sacramento County Department of Health Services, Behavioral Health Services (Mental Health Urgent Care)',
      'Mental Health',
    );
    expect(t).toContain('(Mental Health Urgent Care): Mental Health');
    expect(t.length).toBeLessThanOrEqual(TITLE_MAX);
  });
  it('leads with a program too long to sit beside the organization', () => {
    const t = listingTitle(
      'Placer County Health and Human Services (Adult System of Care, Crisis Services and Suicide Prevention Resources)',
      'Crisis Help Lines',
    );
    expect(t.startsWith('Adult System of Care')).toBe(true);
    expect(t.length).toBeLessThanOrEqual(TITLE_MAX);
  });
});

describe('clip', () => {
  it('cuts at a word boundary', () => {
    expect(clip('one two three four', 12)).toBe('one two…');
  });
});

describe('postalAddress', () => {
  it('splits a street address', () => {
    expect(postalAddress('1351 North C Street, Sacramento, CA 95811')).toEqual({
      '@type': 'PostalAddress',
      streetAddress: '1351 North C Street',
      addressLocality: 'Sacramento',
      addressRegion: 'CA',
      postalCode: '95811',
      addressCountry: 'US',
    });
  });
  it('keeps suite numbers in the street line', () => {
    expect(postalAddress('406 Sunrise Avenue, Suite 100, Roseville, CA 95661')).toMatchObject({
      streetAddress: '406 Sunrise Avenue, Suite 100',
      addressLocality: 'Roseville',
    });
  });
  it('leaves other text as it is', () => {
    expect(postalAddress('Call for address')).toBe('Call for address');
    expect(postalAddress('P.O. Box 487, Sacramento, CA 95812')).toBe(
      'P.O. Box 487, Sacramento, CA 95812',
    );
    expect(postalAddress(null)).toBeUndefined();
  });
});
