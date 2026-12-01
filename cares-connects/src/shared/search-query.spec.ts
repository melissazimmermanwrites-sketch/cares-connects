import { matchesAllTerms, needsFor, parseSearch, stem } from './search-query';

describe('parseSearch', () => {
  it('turns a typed place into a county and drops filler words', () => {
    expect(parseSearch('diapers in roseville')).toMatchObject({ terms: ['diaper'], county: 'placer' });
  });

  it('knows multi-word places and county names', () => {
    expect(parseSearch('Food bank Elk Grove')).toMatchObject({ terms: ['food', 'bank'], county: 'sacramento' });
    expect(parseSearch('rent help placer county')).toMatchObject({ terms: ['rent'], county: 'placer' });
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
    expect(stem('evicted')).toBe('evict');
    expect(stem('sleeping')).toBe('sleep');
    expect(stem('spring')).toBe('spring');
    expect(stem('need')).toBe('need');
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

describe('needsFor', () => {
  it('uses the chat phrase list for everyday wording', () => {
    expect(needsFor('i am hungry').needs).toContain('food');
    expect(needsFor('I am getting evicted').needs).toContain('shelter-and-housing');
  });

  it('sends violence wording to domestic violence help and crisis lines', () => {
    expect(needsFor('my husband hits me')).toEqual({
      needs: ['domestic-violence-ipv', 'crisis-help-lines'],
      crisis: 'violence',
    });
  });

  it('sends self-harm wording to suicide prevention and crisis lines', () => {
    const r = needsFor('i want to die');
    expect(r.crisis).toBe('self-harm');
    expect(r.needs).toEqual(expect.arrayContaining(['suicide-prevention', 'crisis-help-lines']));
  });

  it('finds nothing in a plain search for a thing', () => {
    expect(needsFor('xyzzy').needs).toEqual([]);
  });
});
