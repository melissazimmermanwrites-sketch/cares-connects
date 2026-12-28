import { describe, expect, it } from 'vitest';
import { clip, DESCRIPTION_MAX, listingDescription, listingTitle, postalAddress, TITLE_MAX } from './listing-seo';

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
  it('leads with a program too long to sit beside the organization', () => {
    const t = listingTitle(
      'Placer County Health and Human Services (Adult System of Care, Crisis Services and Suicide Prevention Resources)',
      'Crisis Help Lines',
    );
    expect(t.startsWith('Adult System of Care')).toBe(true);
    expect(t.length).toBeLessThanOrEqual(TITLE_MAX);
  });
});

const placer = { statewide: false, counties: [{ name: 'Placer' }] };
const sacramento = { statewide: false, counties: [{ name: 'Sacramento' }] };
const both = { statewide: false, counties: [{ name: 'Placer' }, { name: 'Sacramento' }] };

describe('listingTitle with a place', () => {
  it('names the kind of help and the county', () => {
    expect(listingTitle('WEAVE, Inc.', 'Domestic Violence / IPV', sacramento)).toBe('WEAVE, Inc.: Domestic Violence / IPV in Sacramento County');
    expect(listingTitle('Covered California', 'Food', both)).toBe('Covered California: Food in Placer & Sacramento · CARES Connects');
  });
  it('leads with the program for a county department', () => {
    expect(listingTitle('Placer County Health and Human Services (In-Home Supportive Services, IHSS)', 'Disability Support', placer)).toBe(
      'In-Home Supportive Services (IHSS) in Placer County · CARES Connects',
    );
  });
  it("doesn't repeat a county the name already says, or add one to a statewide program", () => {
    expect(listingTitle('NAMI Placer County', 'Mental Health', placer)).toBe('NAMI Placer County: Mental Health · CARES Connects');
    expect(listingTitle('Medi-Cal Dental', 'Food', { ...both, statewide: true })).toBe('Medi-Cal Dental: Food · CARES Connects');
  });
  it('drops the category before the county, and a description of the organization before its name', () => {
    expect(listingTitle('Lutheran Social Services of Northern California', 'Shelter & Housing', sacramento)).toBe(
      'Lutheran Social Services of Northern California in Sacramento County',
    );
    expect(listingTitle('CalFresh (administered by Placer County HHSA and Sacramento County DHA)', 'Financial Aid', both)).toBe(
      'CalFresh: Financial Aid in Placer & Sacramento · CARES Connects',
    );
  });
  it('keeps a short organization in front of a long program', () => {
    const t = listingTitle('WEAVE, Inc. (Sex Trafficking Services and Anti-Trafficking Response Team, Sacramento)', 'Human Trafficking', sacramento);
    expect(t.startsWith('WEAVE, Inc. (Sex Trafficking Services')).toBe(true);
    expect(t.length).toBeLessThanOrEqual(TITLE_MAX);
  });
});

describe('listingDescription', () => {
  const base = { ...placer, name: 'X', mission: null, phone: '(530) 889-7115 ext. 2' };
  it('says what it is, where, and the phone number', () => {
    expect(listingDescription({ ...base, services: 'Free food pantry.' })).toBe('Free food pantry. Serves Placer County. Call (530) 889-7115.');
    expect(listingDescription({ ...base, ...both, phone: null, services: 'Free rides' })).toBe('Free rides. Serves Placer and Sacramento counties.');
  });
  it('fits, however long the services text is', () => {
    const d = listingDescription({ ...base, services: 'Help with rent and deposits for families '.repeat(9) });
    expect(d.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(d.endsWith('… Serves Placer County. Call (530) 889-7115.')).toBe(true);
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
