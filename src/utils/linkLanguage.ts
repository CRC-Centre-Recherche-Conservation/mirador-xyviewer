/**
 * Language choice among linked resources (IIIF Presentation 3 §3.2, §3.3.1):
 * `homepage`, `rendering` and `seeAlso` entries may carry `language`, so a client
 * can show only the one written for the reader.
 */

/** A linked resource; `language` is a BCP 47 tag or a list of tags (v3), possibly absent. */
export type LanguageTaggedLink = { language?: unknown } | object;

const norm = (tag: string): string => tag.trim().toLowerCase().replace(/_/g, '-');

/** Same tag, or one is the other's parent (`fr` / `fr-FR`), case-insensitive. */
function tagsMatch(a: string, b: string): boolean {
  const x = norm(a);
  const y = norm(b);
  return !!x && !!y && (x === y || x.startsWith(`${y}-`) || y.startsWith(`${x}-`));
}

/** Language tags of a link, [] when it declares none. */
export function linkLanguages(link: LanguageTaggedLink | null | undefined): string[] {
  const raw = (link as { language?: unknown } | null | undefined)?.language;
  const list = Array.isArray(raw) ? raw : [raw];
  return list.filter((l): l is string => typeof l === 'string' && l.trim() !== '');
}

/**
 * Keep the links that suit the reader.
 *
 * Links without `language` are always kept. Of the tagged ones, those matching the
 * first language of `preferred` that any of them matches are kept (the list is the
 * fallback chain: current language, then fallbacks). If none matches, every tagged
 * link is kept, so a link is never hidden for lack of a translation. The input array
 * is returned as is when nothing is tagged.
 */
export function filterLinksByLanguage<T extends LanguageTaggedLink>(
  links: readonly T[],
  preferred: string | readonly string[] | undefined | null,
): T[] {
  const tagged = links.filter((l) => linkLanguages(l).length > 0);
  if (tagged.length === 0) return links as T[];
  const prefs = (Array.isArray(preferred) ? preferred : [preferred]).filter(
    (p): p is string => typeof p === 'string' && p.trim() !== '',
  );
  for (const pref of prefs) {
    const matching = tagged.filter((l) => linkLanguages(l).some((t) => tagsMatch(t, pref)));
    if (matching.length > 0) {
      const keep = new Set<T>(matching);
      return links.filter((l) => linkLanguages(l).length === 0 || keep.has(l));
    }
  }
  return links as T[];
}
