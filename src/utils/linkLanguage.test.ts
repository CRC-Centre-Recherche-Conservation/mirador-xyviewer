import { describe, it, expect } from 'vitest';
import { filterLinksByLanguage, linkLanguages } from './linkLanguage';

const en = { id: 'en', language: ['en'] };
const fr = { id: 'fr', language: ['fr'] };
const plain = { id: 'plain' };

describe('filterLinksByLanguage', () => {
  it('returns the input when no link has a language', () => {
    const links = [plain, { id: 'b' }];
    expect(filterLinksByLanguage(links, 'fr')).toBe(links);
  });
  it('keeps untagged links and the matching one', () => {
    expect(filterLinksByLanguage([en, plain, fr], ['fr'])).toEqual([plain, fr]);
  });
  it('matches case-insensitively, string or array', () => {
    expect(filterLinksByLanguage([{ id: 'a', language: 'FR' }, en], 'fr')).toEqual([{ id: 'a', language: 'FR' }]);
  });
  it('matches a regional current language against a bare tag and the reverse', () => {
    expect(filterLinksByLanguage([en, fr], 'fr-FR')).toEqual([fr]);
    const frFR = { id: 'x', language: ['fr-FR'] };
    expect(filterLinksByLanguage([en, frFR], 'fr')).toEqual([frFR]);
  });
  it('does not match unrelated tags sharing letters', () => {
    expect(filterLinksByLanguage([{ id: 'a', language: 'fra' }, en], 'fr')).toEqual([{ id: 'a', language: 'fra' }, en]);
  });
  it('falls back through the preference list', () => {
    expect(filterLinksByLanguage([en, fr], ['de', 'en'])).toEqual([en]);
  });
  it('keeps every link when nothing matches', () => {
    expect(filterLinksByLanguage([en, fr], ['de'])).toEqual([en, fr]);
    expect(filterLinksByLanguage([en, fr], undefined)).toEqual([en, fr]);
  });
  it.each(['und', 'ZXX', 'mul', 'none', '@none'])('treats %s as untagged', (code) => {
    const neutral = { id: 'n', language: [code] };
    expect(linkLanguages(neutral)).toEqual([]);
    expect(filterLinksByLanguage([en, neutral, fr], ['fr'])).toEqual([neutral, fr]);
  });
  it('matches the same primary subtag as a last resort', () => {
    const frFR = { id: 'x', language: ['fr-FR'] };
    expect(filterLinksByLanguage([en, frFR], 'fr-CA')).toEqual([frFR]);
  });
  it('prefers an exact match on a later language over a primary match', () => {
    const frFR = { id: 'x', language: ['fr-FR'] };
    expect(filterLinksByLanguage([en, frFR], ['fr-CA', 'en'])).toEqual([en]);
  });
  it('keeps several matches', () => {
    const multi = { id: 'm', language: ['fr', 'en'] };
    expect(filterLinksByLanguage([multi, fr, en], 'fr')).toEqual([multi, fr]);
  });
});

describe('linkLanguages', () => {
  it('normalizes string, array and junk', () => {
    expect(linkLanguages({ language: 'fr' })).toEqual(['fr']);
    expect(linkLanguages({ language: ['fr', 3, ''] })).toEqual(['fr']);
    expect(linkLanguages(null)).toEqual([]);
  });
});
