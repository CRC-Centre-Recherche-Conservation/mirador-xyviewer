/**
 * Pure selection of the body to show among language alternatives: TextualBody
 * variants (IIIF §4.4) and Choice items (WADM §4.3).
 */
import type { AnnotationBody, ChoiceBody, LocalizedString } from '../types/iiif';
import { isTextualBody, stringPurposes, stringLanguages } from '../types/iiif';
import { pickLanguageKey } from './localization';

/**
 * Among TextualBodies that differ only by language (same type, format and explicit
 * purpose), keep the reader's language (IIIF §4.4 / W3C `language`). Without a purpose,
 * two languages may be two texts (a transcription and a comment). Bodies without a
 * purpose or a language, bodies that are alone in their group and non-textual bodies are kept;
 * order is preserved.
 * @internal Not part of the public API.
 */
export function selectLanguageVariants(
  bodies: AnnotationBody[],
  preferredLanguages: string[]
): AnnotationBody[] {
  const groups = new Map<string, string[]>();
  const groupKey = (b: AnnotationBody) =>
    JSON.stringify([b.type, stringPurposes(b).sort(), b.format ?? '']);
  // Only a single string `language` tags a TextualBody variant; other shapes are left alone.
  const langOf = (b: AnnotationBody): string | undefined =>
    isTextualBody(b) && stringPurposes(b).length > 0 && typeof b.language === 'string' && b.language ? b.language : undefined;

  for (const b of bodies) {
    const lang = langOf(b);
    if (!lang) continue;
    const k = groupKey(b);
    const langs = groups.get(k) ?? [];
    if (!langs.some((l) => l.toLowerCase() === lang.toLowerCase())) langs.push(lang);
    groups.set(k, langs);
  }

  const chosen = new Map<string, string>();
  for (const [k, langs] of groups) {
    if (langs.length < 2) continue;
    // Null prototype: `language` is untrusted and may be "__proto__".
    const map = Object.create(null) as LocalizedString;
    for (const l of langs) map[l] = [l];
    const picked = pickLanguageKey(map, preferredLanguages);
    if (picked) chosen.set(k, picked.toLowerCase());
  }
  if (chosen.size === 0) return bodies;

  return bodies.filter((b) => {
    const lang = langOf(b);
    if (!lang) return true;
    const picked = chosen.get(groupKey(b));
    return picked === undefined || lang.toLowerCase() === picked;
  });
}

/**
 * The Choice item to show (WADM §4.3, IIIF cookbook 0346): the one in the reader's
 * language, else the first.
 * @internal Not part of the public API.
 */
export function pickChoiceItem(
  choice: ChoiceBody,
  preferredLanguages: string[]
): AnnotationBody | undefined {
  const items = choice.items.filter((i) => i && typeof i === 'object');
  // Null prototype: `language` is untrusted and may be "__proto__".
  const map = Object.create(null) as LocalizedString;
  for (const i of items) for (const lang of stringLanguages(i)) map[lang] = [lang];
  const picked = pickLanguageKey(map, preferredLanguages);
  // pickLanguageKey falls back to any key: only keep a real match for the reader.
  const primary = (t: string) => t.toLowerCase().split(/[-_]/)[0];
  if (picked && preferredLanguages.some((p) => p && primary(p) === primary(picked))) {
    const match = items.find((i) =>
      stringLanguages(i).some((l) => l.toLowerCase() === picked.toLowerCase())
    );
    if (match) return match;
  }
  return items[0];
}
