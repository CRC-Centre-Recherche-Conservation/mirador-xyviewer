/**
 * LocalizedLinksPlugin
 *
 * Opt-in. Mirador's "About this item" links list every `homepage`, `rendering`,
 * `seeAlso` and v2 `related` entry of the manifest, ignoring their `language`
 * (IIIF Presentation 3 §3.3.1). This wrap of `ManifestRelatedLinks` drops the
 * entries written for another language than the reader's, via `filterLinksByLanguage`.
 * It does nothing for a manifest whose links carry no `language`.
 */
import React from 'react';
import type { MiradorState, MiradorPlugin } from '../types/mirador';
import { filterLinksByLanguage } from '../utils/linkLanguage';
import { containPlugin } from './containPlugin';

type Link = { value?: string };

/** Ids to hide, per Mirador prop. */
export interface HiddenLinkIds {
  homepage: ReadonlySet<string>;
  related: ReadonlySet<string>;
  renderings: ReadonlySet<string>;
  seeAlso: ReadonlySet<string>;
}

/** Manifest property behind each Mirador prop. */
const PROPS: Array<[keyof HiddenLinkIds, string]> = [
  ['homepage', 'homepage'],
  ['related', 'related'],
  ['renderings', 'rendering'],
  ['seeAlso', 'seeAlso'],
];

const linkId = (l: Record<string, unknown>): string =>
  typeof l.id === 'string' ? l.id : typeof l['@id'] === 'string' ? (l['@id'] as string) : '';

/**
 * Ids of the links to hide for the given language preferences, or undefined when none.
 * @internal Exposed for tests; not part of the public API.
 */
export function hiddenLinkIds(manifest: unknown, preferred: string[]): HiddenLinkIds | undefined {
  if (!manifest || typeof manifest !== 'object') return undefined;
  const json = manifest as Record<string, unknown>;
  const out = {} as Record<keyof HiddenLinkIds, Set<string>>;
  let any = false;
  for (const [prop, key] of PROPS) {
    out[prop] = new Set();
    const raw = json[key];
    const links = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(
      (l): l is Record<string, unknown> => !!l && typeof l === 'object',
    );
    const keptLinks = new Set(filterLinksByLanguage(links, preferred));
    // An id is hidden only when no kept link has it.
    const keptIds = new Set([...keptLinks].map(linkId));
    for (const l of links) {
      const id = linkId(l);
      if (id && !keptLinks.has(l) && !keptIds.has(id)) {
        out[prop].add(id);
        any = true;
      }
    }
  }
  return any ? out : undefined;
}

// The state mapping must return the same object for the same input, or the panel re-renders on every store change.
const cache = new WeakMap<object, Map<string, HiddenLinkIds | undefined>>();

/**
 * Language of the window's info panel: the companion window's locale (Mirador's
 * language picker), else `config.language`. The fallback is `config.language` and
 * `config.fallbackLanguages`, which Mirador's own label lookup falls back to.
 * @internal Exposed for tests; not part of the public API.
 */
export function mapStateToProps(
  state: MiradorState,
  { targetProps }: { targetProps: { windowId: string; companionWindowId?: string } },
) {
  const { windowId, companionWindowId } = targetProps;
  const manifestId = state.windows?.[windowId]?.manifestId;
  const json = manifestId ? state.manifests?.[manifestId]?.json : undefined;
  if (!json || typeof json !== 'object') return { hiddenLinkIds: undefined };

  const cw = companionWindowId
    ? (state.companionWindows as Record<string, { locale?: string }> | undefined)?.[companionWindowId]
    : undefined;
  const config = (state.config ?? {}) as { language?: string; fallbackLanguages?: string | string[] };
  const preferred = [cw?.locale, config.language, ...[config.fallbackLanguages ?? []].flat()].filter(
    (l): l is string => typeof l === 'string' && l !== '',
  );
  const key = preferred.join('|');
  let byLang = cache.get(json);
  if (!byLang) cache.set(json, (byLang = new Map()));
  if (!byLang.has(key)) byLang.set(key, hiddenLinkIds(json, preferred));
  return { hiddenLinkIds: byLang.get(key) };
}

const without = (list: Link[] | null | undefined, hidden: ReadonlySet<string>) =>
  Array.isArray(list) && hidden.size ? list.filter((l) => !(l?.value && hidden.has(l.value))) : list;

interface PluginProps {
  targetProps: Record<string, unknown>;
  TargetComponent: React.ComponentType<Record<string, unknown>>;
  children?: React.ReactNode;
  hiddenLinkIds?: HiddenLinkIds;
}

export const LocalizedLinksPluginComponent: React.FC<PluginProps> = ({
  targetProps,
  TargetComponent,
  children,
  hiddenLinkIds: hidden,
}) => {
  const props = hidden
    ? {
        ...targetProps,
        homepage: without(targetProps.homepage as Link[], hidden.homepage),
        related: without(targetProps.related as Link[], hidden.related),
        renderings: without(targetProps.renderings as Link[], hidden.renderings),
        seeAlso: without(targetProps.seeAlso as Link[], hidden.seeAlso),
      }
    : targetProps;
  // Later plugins of the wrap chain receive the filtered props, also as `targetProps`.
  if (React.isValidElement(children)) {
    return React.cloneElement(children as React.ReactElement<Record<string, unknown>>, { ...props, targetProps: props });
  }
  return <TargetComponent {...props} />;
};

export const localizedLinksPlugin: MiradorPlugin = containPlugin({
  target: 'ManifestRelatedLinks',
  mode: 'wrap',
  name: 'LocalizedLinksPlugin',
  component: LocalizedLinksPluginComponent as unknown as MiradorPlugin['component'],
  mapStateToProps: mapStateToProps as unknown as MiradorPlugin['mapStateToProps'],
});

export default localizedLinksPlugin;
