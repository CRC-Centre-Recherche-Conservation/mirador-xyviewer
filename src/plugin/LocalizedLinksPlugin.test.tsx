import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { mapStateToProps, hiddenLinkIds, LocalizedLinksPluginComponent, localizedLinksPlugin } from './LocalizedLinksPlugin';
import type { MiradorState } from '../types/mirador';

const manifest = {
  homepage: [
    { id: 'https://x.org/en', language: ['en'] },
    { id: 'https://x.org/fr', language: ['fr'] },
    { id: 'https://x.org/any' },
  ],
  seeAlso: [{ id: 'https://x.org/a.json' }],
  related: [{ '@id': 'https://x.org/r-en', language: 'en' }, { '@id': 'https://x.org/r-de', language: 'de' }],
};

const state = (language: string, json: unknown = manifest, cwLocale?: string) =>
  ({
    windows: { w: { id: 'w', manifestId: 'm' } },
    manifests: { m: { id: 'm', json } },
    companionWindows: { cw: { locale: cwLocale } },
    config: { language },
  }) as unknown as MiradorState;
const own = { targetProps: { windowId: 'w', companionWindowId: 'cw' } };

describe('mapStateToProps', () => {
  it('hides the links of the other language', () => {
    const h = mapStateToProps(state('fr'), own).hiddenLinkIds!;
    expect([...h.homepage]).toEqual(['https://x.org/en']);
    expect(h.related.size).toBe(0); // no `related` entry is in French: all kept
  });
  it('companion window locale wins over config.language', () => {
    expect([...mapStateToProps(state('fr', manifest, 'en'), own).hiddenLinkIds!.homepage]).toEqual(['https://x.org/fr']);
  });
  it('is a no-op when nothing has a language', () => {
    expect(mapStateToProps(state('fr', { homepage: [{ id: 'a' }] }), own).hiddenLinkIds).toBeUndefined();
    expect(mapStateToProps(state('fr', null), own).hiddenLinkIds).toBeUndefined();
  });
  it('returns a stable object for the same input', () => {
    const s = state('fr');
    expect(mapStateToProps(s, own).hiddenLinkIds).toBe(mapStateToProps(s, own).hiddenLinkIds);
  });
  it('falls back to every link when no language matches', () => {
    expect(mapStateToProps(state('ja'), own).hiddenLinkIds).toBeUndefined();
  });
});

describe('hiddenLinkIds', () => {
  it('handles v2 related with a string language', () => {
    const h = hiddenLinkIds(manifest, ['de'])!;
    expect([...h.related]).toEqual(['https://x.org/r-en']);
  });
});

describe('hiddenLinkIds with a shared id', () => {
  it('does not hide an id that a kept link also has', () => {
    const json = { homepage: [{ id: 'https://x.org/p', language: 'en' }, { id: 'https://x.org/p', language: 'fr' }, { id: 'https://x.org/q', language: 'en' }] };
    expect([...hiddenLinkIds(json, ['fr'])!.homepage]).toEqual(['https://x.org/q']);
  });
});

describe('LocalizedLinksPluginComponent', () => {
  const Target = ({ homepage, seeAlso }: { homepage: Array<{ value: string }>; seeAlso: Array<{ value: string }> }) => (
    <ul>{[...homepage, ...seeAlso].map((l) => <li key={l.value}>{l.value}</li>)}</ul>
  );
  const targetProps = {
    homepage: [{ value: 'https://x.org/en' }, { value: 'https://x.org/fr' }, { value: 'https://x.org/any' }],
    seeAlso: [{ value: 'https://x.org/a.json' }],
  };
  it('renders only the filtered links', () => {
    const hiddenLinkIds = mapStateToProps(state('fr'), own).hiddenLinkIds;
    render(<LocalizedLinksPluginComponent targetProps={targetProps} TargetComponent={Target as never} hiddenLinkIds={hiddenLinkIds} />);
    expect(screen.queryByText('https://x.org/en')).toBeNull();
    expect(screen.getByText('https://x.org/fr')).toBeTruthy();
    expect(screen.getByText('https://x.org/any')).toBeTruthy();
    expect(screen.getByText('https://x.org/a.json')).toBeTruthy();
  });
  it('passes everything through when nothing is hidden', () => {
    render(<LocalizedLinksPluginComponent targetProps={targetProps} TargetComponent={Target as never} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
  });
  it('feeds an inner wrap plugin that spreads targetProps with the filtered links', () => {
    const hiddenLinkIds = mapStateToProps(state('fr'), own).hiddenLinkIds;
    const Inner = ({ targetProps: tp, TargetComponent }: { targetProps: Record<string, unknown>; TargetComponent: React.ComponentType<Record<string, unknown>> }) => (
      <TargetComponent {...tp} />
    );
    render(
      <LocalizedLinksPluginComponent targetProps={targetProps} TargetComponent={Target as never} hiddenLinkIds={hiddenLinkIds}>
        <Inner targetProps={targetProps} TargetComponent={Target as never} />
      </LocalizedLinksPluginComponent>,
    );
    expect(screen.queryByText('https://x.org/en')).toBeNull();
    expect(screen.getByText('https://x.org/fr')).toBeTruthy();
  });
  it('reaches the target through two nested wrap levels, without a stray targetProps', () => {
    const hiddenLinkIds = mapStateToProps(state('fr'), own).hiddenLinkIds;
    type P = { targetProps: Record<string, unknown>; TargetComponent: React.ComponentType<Record<string, unknown>>; children?: React.ReactNode };
    // Built like Mirador's withPlugins: each level carries its own copy of the props.
    const Passthrough = ({ targetProps: tp, TargetComponent, children }: P) => <>{children ?? <TargetComponent {...tp} />}</>;
    const Spy = (props: Record<string, unknown>) => {
      expect('targetProps' in props).toBe(false);
      return <Target {...(props as unknown as React.ComponentProps<typeof Target>)} />;
    };
    render(
      <LocalizedLinksPluginComponent targetProps={targetProps} TargetComponent={Spy as never} hiddenLinkIds={hiddenLinkIds}>
        <Passthrough targetProps={targetProps} {...targetProps} TargetComponent={Spy as never}>
          <Passthrough targetProps={targetProps} {...targetProps} TargetComponent={Spy as never} />
        </Passthrough>
      </LocalizedLinksPluginComponent>,
    );
    expect(screen.queryByText('https://x.org/en')).toBeNull();
    expect(screen.getByText('https://x.org/fr')).toBeTruthy();
  });
  it('declares a wrap of ManifestRelatedLinks', () => {
    expect(localizedLinksPlugin).toMatchObject({ target: 'ManifestRelatedLinks', mode: 'wrap' });
  });
});
