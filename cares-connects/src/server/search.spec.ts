import { ftsPhrase, MIN_INDEXED_SEARCH } from './queries';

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
