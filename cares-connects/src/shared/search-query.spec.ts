import { editDistance, fixSpelling, matchesAllTerms, needsFor, normalizeSearch, parseSearch, phoneParts, phoneSearch, splitRunOns, stem } from './search-query';

describe('parseSearch', () => {
  it('turns a typed place into a county and drops filler words', () => {
    expect(parseSearch('diapers in roseville')).toMatchObject({ terms: ['diaper'], county: 'placer' });
  });

  it('keeps the towns typed, but not county names', () => {
    expect(parseSearch('food pantry loomis')).toMatchObject({ terms: ['food', 'pantry'], county: 'placer', towns: ['loomis'] });
    expect(parseSearch('food bank elk grove').towns).toEqual(['elk grove']);
    expect(parseSearch('rent help placer county').towns).toBeUndefined();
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

  it('allows ordinary word endings only', () => {
    expect(matchesAllTerms('Help for caregivers', ['car'])).toBe(false);
    expect(matchesAllTerms('Free car repairs', ['car', 'repair'])).toBe(true);
    expect(matchesAllTerms('Eviction defense', ['evict'])).toBe(true);
    expect(matchesAllTerms('Food pantry', ['pantr'])).toBe(true);
    expect(matchesAllTerms('Current residents', ['rent'])).toBe(false);
  });

  it('lets a stem cut from a longer word end in e', () => {
    expect(matchesAllTerms('Affordable house', ['hous'], ['hous'])).toBe(true);
    expect(matchesAllTerms('Affordable house', ['hous'])).toBe(false);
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
      situation: true,
    });
  });

  it('sends self-harm wording to suicide prevention and crisis lines', () => {
    const r = needsFor('i want to die');
    expect(r.crisis).toBe('self-harm');
    expect(r.needs).toEqual(expect.arrayContaining(['suicide-prevention', 'crisis-help-lines']));
  });

  it('tells a described situation from a named thing', () => {
    expect(needsFor('i am hungry').situation).toBe(true);
    expect(needsFor('i have nowhere to sleep').situation).toBe(true);
    expect(needsFor('my husband hits me').situation).toBe(true);
    expect(needsFor('dentist').situation).toBeUndefined();
    expect(needsFor('food bank').situation).toBeUndefined();
  });

  it('finds nothing in a plain search for a thing', () => {
    expect(needsFor('xyzzy').needs).toEqual([]);
  });
});

describe('utility bill searches (S2)', () => {
  it('spells PG&E and shut off one way, in searches and listings alike', () => {
    expect(normalizeSearch('PG&E')).toBe('pge');
    expect(normalizeSearch('pg and e bill')).toBe('pge bill');
    expect(normalizeSearch('Shut-off notice')).toBe('shutoff notice');
    expect(normalizeSearch('shut off prevention')).toBe('shutoff prevention');
    expect(normalizeSearch('PG&E and SMUD customers')).toBe('pge and smud customers');
  });

  it('drops urgency words, so a long sentence keeps only the words that matter', () => {
    expect(parseSearch('Need help asap paying my pg&e and smud bills').terms).toEqual(['pge', 'smud', 'bill']);
  });

  it('points utility names to Financial Aid, as a situation when a bill is the trouble', () => {
    expect(needsFor('Need help asap paying my pg&e and smud bills')).toMatchObject({ needs: ['financial-aid'], situation: true });
    expect(needsFor('Pge shut offnotice')).toMatchObject({ needs: ['financial-aid'], situation: true });
    expect(needsFor('smud').needs).toEqual(['financial-aid']);
    expect(needsFor('smud').situation).toBeUndefined();
  });

  it('splits run-together words as a second try', () => {
    expect(splitRunOns('pge shut offnotice')).toBe('pge shut off notice');
    expect(parseSearch('Pge shut offnotice')).toMatchObject({
      terms: ['pge', 'shut', 'offnotice'],
      split: { terms: ['pge', 'shutoff', 'notice'] },
    });
    expect(splitRunOns('foodbank')).toBe('food bank');
  });

  it('leaves known words and short filler alone', () => {
    expect(splitRunOns('therapist')).toBe('therapist');
    expect(splitRunOns('diapers')).toBe('diapers');
    expect(parseSearch('food pantry roseville').split).toBeUndefined();
  });
});

describe('seeker test set fixes (PR1)', () => {
  it('reads common Spanish words as the English words listings use', () => {
    expect(parseSearch('ayuda con comida').terms).toEqual(['food']);
    expect(parseSearch('necesito ayuda con la renta').terms).toEqual(['rent']);
    expect(parseSearch('clinica gratis sacramento')).toMatchObject({ terms: ['clinic'], county: 'sacramento' });
    expect(parseSearch('abogado gratis inmigracion').terms).toEqual(['legal', 'immigration']);
  });

  it('matches everyday forms listings rarely use', () => {
    expect(parseSearch('help for my autistic son').terms).toEqual(['autism', 'son']);
    expect(needsFor('free clothes for job interview').needs).toContain('clothing');
  });

  it('knows situations people describe in the search box', () => {
    expect(needsFor('sleeping in my car need somewhere safe')).toMatchObject({ needs: ['shelter-and-housing'], situation: true });
    expect(needsFor('get paid to take care of my mom')).toMatchObject({ needs: ['in-home-help'], situation: true });
  });

  it('keeps admin search literal', () => {
    expect(parseSearch('comida', { places: false }).terms).toEqual(['comida']);
  });
});

describe('everyday names, accents and misspellings', () => {
  it('keeps the letters of accented words', () => {
    expect(normalizeSearch('Pañales y clínica')).toBe('panales y clinica');
    expect(parseSearch('abogado de inmigración').terms).toEqual(['legal', 'immigration']);
  });

  it('reads everyday program names as the names listings use', () => {
    expect(parseSearch('food stamps').terms).toEqual(['calfresh']);
    expect(parseSearch('snap').terms).toEqual(['calfresh']);
    expect(parseSearch('section8 roseville')).toMatchObject({ terms: ['section', '8'], county: 'placer' });
    expect(parseSearch('cash assistance').terms).toEqual(['cash', 'aid']);
    expect(needsFor('rehab').needs).toContain('substance-abuse-and-recovery');
  });

  it('treats child care and day care as one word, and daycare as child care unless it is for an adult', () => {
    expect(parseSearch('child care help').terms).toEqual(['childcare']);
    expect(parseSearch('daycare for my toddler').terms).toEqual(['childcare']);
    expect(parseSearch('adult day care').terms).toEqual(['adult', 'daycare']);
    expect(parseSearch('daycare for my dad').terms).toEqual(['daycare']);
    expect(matchesAllTerms('free child care for parents', ['childcare'])).toBe(true);
    expect(matchesAllTerms('foster child health care', ['childcare'])).toBe(false);
  });

  it('drops "my mom" when there is anything else to go on', () => {
    expect(parseSearch('dementia care for my mom').terms).toEqual(['dementia', 'care']);
    expect(parseSearch('job training for single moms').terms).toContain('mom');
    expect(parseSearch('for my mom').terms).toEqual(['mom']);
  });

  it('offers a corrected search for likely misspellings', () => {
    expect(fixSpelling('homless shelter rosevile')).toBe('homeless shelter roseville');
    expect(parseSearch('homless shelter rosevile').fixed).toMatchObject({ terms: ['homeless', 'shelter'], county: 'placer', towns: ['roseville'] });
    expect(fixSpelling('hotel vouthcher')).toBe('hotel voucher');
    expect(fixSpelling('help for my mom with alzhiemers')).toBe('help for my mom with alzheimers');
  });

  it('leaves correct words and short or unusual names alone', () => {
    for (const text of ['hearing aids', 'elica dental', 'chapa de', 'lighthouse', 'xyzzy', 'counselors', 'shelters']) {
      expect(fixSpelling(text)).toBe(text);
    }
    expect(parseSearch('diapers in roseville').fixed).toBeUndefined();
  });

  it('counts a swap of neighbors as one change', () => {
    expect(editDistance('shleter', 'shelter')).toBe(1);
    expect(editDistance('rent', 'tent')).toBe(1);
    expect(editDistance('food', 'food')).toBe(0);
  });

  it('knows when the whole search is a phone number', () => {
    expect(phoneSearch('(916) 555-0100')).toBe('9165550100');
    expect(phoneSearch('+1 916.555.0100')).toBe('9165550100');
    expect(phoneSearch('555-0100')).toBe('5550100');
    expect(phoneSearch('988')).toBeUndefined();
    expect(phoneSearch('call 916-555-0100')).toBeUndefined();
    expect(phoneParts('9165550100')).toEqual(['916', '555', '0100']);
  });
});

describe('crisis wording in Spanish and misspelled', () => {
  it('recognizes self-harm', () => {
    for (const text of ['quiero morir', 'me quiero matar', 'no quiero vivir', 'suiside help', 'i feel sucidal', 'suicidio']) {
      expect(needsFor(text).crisis, text).toBe('self-harm');
    }
  });

  it('recognizes violence', () => {
    for (const text of ['mi esposo me pega', 'me golpeó', 'tengo miedo de mi pareja']) {
      expect(needsFor(text).crisis, text).toBe('violence');
    }
    expect(needsFor('violencia doméstica').needs).toContain('domestic-violence-ipv');
  });

  it('does not raise it for ordinary searches', () => {
    for (const text of ['no quiero vivir en la calle', 'pago de renta', 'success story', 'acid reflux', 'busco trabajo']) {
      expect(needsFor(text).crisis, text).toBeUndefined();
    }
  });
});
