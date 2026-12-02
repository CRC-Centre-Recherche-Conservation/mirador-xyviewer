import { describe, it, expect, vi } from 'vitest';
import { collectResourceLinks, entryUrl } from './resourceLinks';
import type { SeeAlsoEntry } from '../types/iiif';

const e = (id: string, extra: Record<string, unknown> = {}) => ({ id, ...extra }) as unknown as SeeAlsoEntry;

describe('entryUrl', () => {
  it('reads a string id or an object id url', () => {
    expect(entryUrl(e('https://x.example/a'))).toBe('https://x.example/a');
    expect(entryUrl({ id: { url: 'https://x.example/b' } } as unknown as SeeAlsoEntry)).toBe('https://x.example/b');
    expect(entryUrl({ id: { url: 3 } } as unknown as SeeAlsoEntry)).toBe('');
    expect(entryUrl(undefined)).toBe('');
  });
});

describe('collectResourceLinks', () => {
  it('orders homepage, rendering, seeAlso and tags the source', () => {
    const out = collectResourceLinks({
      seeAlso: e('https://x.example/s'),
      homepage: [e('https://x.example/h')],
      rendering: e('https://x.example/r'),
    });
    expect(out.map((l) => [l.source, l.url])).toEqual([
      ['homepage', 'https://x.example/h'],
      ['rendering', 'https://x.example/r'],
      ['seeAlso', 'https://x.example/s'],
    ]);
  });

  it('drops invalid, hidden and repeated urls, reporting the invalid ones', () => {
    const onInvalid = vi.fn();
    const out = collectResourceLinks(
      {
        homepage: [e('javascript:alert(1)'), e('https://x.example/h'), 'junk' as unknown as SeeAlsoEntry],
        seeAlso: [e('https://x.example/h'), e('https://x.example/hidden')],
      },
      { hidden: new Set(['https://x.example/hidden']), onInvalid },
    );
    expect(out.map((l) => l.url)).toEqual(['https://x.example/h']);
    expect(onInvalid).toHaveBeenCalledTimes(1);
  });

  it('keeps the reader language per property, and falls back to all when none matches', () => {
    const home = [e('https://x.example/en', { language: ['en'] }), e('https://x.example/fr', { language: ['fr'] })];
    expect(collectResourceLinks({ homepage: home }, { prefs: ['fr'] }).map((l) => l.url)).toEqual(['https://x.example/fr']);
    expect(collectResourceLinks({ homepage: home }, { prefs: ['de'] })).toHaveLength(2);
    expect(collectResourceLinks({ homepage: home })).toHaveLength(2);
  });

  it('does not let a hidden link decide the language kept', () => {
    const home = [e('https://x.example/fr', { language: ['fr'] }), e('https://x.example/en', { language: ['en'] })];
    const out = collectResourceLinks({ homepage: home }, { prefs: ['fr'], hidden: new Set(['https://x.example/fr']) });
    expect(out.map((l) => l.url)).toEqual(['https://x.example/en']);
  });
});
