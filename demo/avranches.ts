/**
 * Links ManuSpectrum's annotation pages to the published Avranches manifest at fetch time, so
 * no copy of either is kept. NOT part of the published plugin.
 */
import {
  AVRANCHES_CANVAS, AVRANCHES_LAYER, AVRANCHES_MANIFEST, AVRANCHES_V3_MANIFEST,
} from './demo-config';

const TIMEOUT_MS = 8000;

/** Annotation page URL of each analysed canvas (`…/page-10` is the page of canvas 10). */
export async function loadAnnotationPages(): Promise<Map<string, string>> {
  const pages = new Map<string, string>();
  try {
    const response = await fetch(AVRANCHES_LAYER, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const layer = (await response.json()) as { otherContent?: unknown[] };
    for (const entry of layer.otherContent ?? []) {
      const id = typeof entry === 'string' ? entry : (entry as { '@id'?: unknown } | null)?.['@id'];
      const n = typeof id === 'string' ? /\/page-(\d+)$/.exec(id)?.[1] : undefined;
      if (n) pages.set(`${AVRANCHES_CANVAS}${n}`, id as string);
    }
  } catch (err) {
    console.warn('[demo] ManuSpectrum annotations are unavailable', err);
  }
  return pages;
}

/** Mirador postprocessor: adds the annotation pages, and the search service when there is one. */
export function linkAvranches(pages: Map<string, string>, searchService?: string) {
  return (url: string, action: Record<string, unknown>): void => {
    const manifest = action.manifestJson as
      | { service?: unknown; sequences?: { canvases?: Record<string, unknown>[] }[] }
      | undefined;
    if (!manifest || (url !== AVRANCHES_MANIFEST && url !== AVRANCHES_V3_MANIFEST)) return;

    if (searchService) {
      manifest.service = [
        ...[manifest.service ?? []].flat(),
        {
          '@context': 'http://iiif.io/api/search/1/context.json',
          '@id': searchService,
          profile: 'http://iiif.io/api/search/1/search',
        },
      ];
    }
    for (const sequence of manifest.sequences ?? []) {
      for (const canvas of sequence.canvases ?? []) {
        const page = pages.get(String(canvas['@id']));
        if (page) canvas.otherContent = [{ '@id': page, '@type': 'sc:AnnotationList' }];
      }
    }
  };
}
