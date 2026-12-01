import { matchesAllTerms, parseSearch, stem } from './search-query';

describe('parseSearch', () => {
  it('turns a typed place into a county and drops filler words', () => {
    expect(parseSearch('diapers in roseville')).toEqual({ terms: ['diaper'], county: 'placer' });
  });

  it('knows multi-word places and county names', () => {
    expect(parseSearch('Food bank Elk Grove')).toEqual({ terms: ['food', 'bank'], county: 'sacramento' });
    expect(parseSearch('rent help placer county')).toEqual({ terms: ['rent'], county: 'placer' });
  });

  it('leaves West Sacramento alone, since it is in Yolo County', () => {
    expect(parseSearch('shelter west sacramento').county).toBeUndefined();
  });

  it('keeps places as words when asked to (admin search)', () => {
    expect(parseSearch('Roseville Home Start', { places: false }).terms).toEqual(['roseville', 'home', 'start']);
  });

  it('searches everything when only filler is typed', () => {
    expect(parseSearch('help near me')).toEqual({ terms: [] });
  });
});

describe('stem', () => {
  it('matches singular and plural forms', () => {
    expect(stem('diapers')).toBe('diaper');
    expect(stem('pantries')).toBe('pantr');
    expect(stem('boxes')).toBe('box');
    expect(stem('glasses')).toBe('glass');
    expect(stem('bus')).toBe('bus');
  });
});

describe('matchesAllTerms', () => {
  it('needs every term at the start of a word', () => {
    expect(matchesAllTerms('Rental assistance for families', ['rent'])).toBe(true);
    expect(matchesAllTerms('Parenting classes', ['rent'])).toBe(false);
    expect(matchesAllTerms('Free diapers and formula', ['diaper', 'formula'])).toBe(true);
    expect(matchesAllTerms('Free diapers', ['diaper', 'formula'])).toBe(false);
  });

  it('ignores apostrophes and punctuation', () => {
    expect(matchesAllTerms("Women's shelter", ['women'])).toBe(true);
  });
});
