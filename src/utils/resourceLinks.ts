/**
 * Links of a resource (IIIF `homepage`, `rendering`, `seeAlso`) as one ordered, filtered list,
 * shared by every view that shows them.
 */

import type { SeeAlsoEntry } from '../types/iiif';
import { filterLinksByLanguage } from './linkLanguage';
import { isValidUrl } from './security';

export type ResourceLinkSource = 'homepage' | 'rendering' | 'seeAlso';

export interface ResourceLink {
  item: SeeAlsoEntry;
  url: string;
  source: ResourceLinkSource;
}

type LinkList = SeeAlsoEntry | SeeAlsoEntry[] | undefined;

/** Plain URL of a link entry (string `id`, or object `id.url`), '' when it has none. */
export function entryUrl(item: SeeAlsoEntry | undefined): string {
  if (typeof item?.id === 'string') return item.id;
  if (item?.id && typeof item.id === 'object' && typeof item.id.url === 'string') return item.id.url;
  return '';
}

/**
 * homepage, rendering, seeAlso merged in that order: valid URLs only, hidden urls dropped,
 * entries declaring another `language` than the reader's dropped (IIIF §3.3.1) per property,
 * first occurrence of a URL wins.
 */
export function collectResourceLinks(
  resource: { homepage?: LinkList; rendering?: LinkList; seeAlso?: LinkList },
  opts: { prefs?: string[]; hidden?: ReadonlySet<string>; onInvalid?: (item: unknown) => void } = {},
): ResourceLink[] {
  const { prefs, hidden, onInvalid } = opts;
  const seen = new Set<string>();
  const out: ResourceLink[] = [];
  for (const source of ['homepage', 'rendering', 'seeAlso'] as const) {
    const list = resource[source];
    const entries = list ? (Array.isArray(list) ? list : [list]) : [];
    const usable: ResourceLink[] = [];
    for (const item of entries) {
      if (!item || typeof item !== 'object') continue;
      const url = entryUrl(item);
      if (!url || !isValidUrl(url)) {
        onInvalid?.(item);
        continue;
      }
      if (hidden?.size && hidden.has(url)) continue;
      usable.push({ item, url, source });
    }
    // Language is filtered after the drops above, so a hidden or invalid link never decides the language kept.
    const kept = prefs ? new Set<unknown>(filterLinksByLanguage(usable.map((u) => u.item), prefs)) : undefined;
    for (const link of usable) {
      if (kept && !kept.has(link.item)) continue;
      if (seen.has(link.url)) continue;
      seen.add(link.url);
      out.push(link);
    }
  }
  return out;
}
