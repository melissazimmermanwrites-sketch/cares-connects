import { ftsPhrase, MIN_INDEXED_SEARCH, TERM_SPELLINGS } from './queries';

describe('ftsPhrase', () => {
  it('wraps the term as one phrase', () => {
    expect(ftsPhrase('mental health')).toBe('"mental health"');
  });

  it('escapes quotes so a search can never break the query', () => {
    expect(ftsPhrase('say "hi"')).toBe('"say ""hi"""');
  });

  it('passes FTS5 operators through as plain text inside the phrase', () => {
    expect(ftsPhrase('food OR NOT shelter*')).toBe('"food OR NOT shelter*"');
  });
});

describe('MIN_INDEXED_SEARCH', () => {
  it('matches the trigram tokenizer, which needs 3 characters', () => {
    expect(MIN_INDEXED_SEARCH).toBe(3);
  });
});

describe('TERM_SPELLINGS', () => {
  it('finds listings that write PG&E or shut-off the usual ways', () => {
    expect(TERM_SPELLINGS['pge']).toContain('pg&e');
    expect(TERM_SPELLINGS['shutoff']).toEqual(expect.arrayContaining(['shut-off', 'shut off']));
  });
});
