/**
 * Tests for the IIIF annotation normalizer.
 *
 * Covers the adapter registry (recognition + selection), Presentation 3 / 2
 * field mapping (annotation/body/target/seeAlso/localized values), multi-body,
 * duplicate-id safety, mixed containers, robustness, a v2/v3 round-trip
 * equivalence assertion, and registry extensibility for a future format.
 */
import { describe, it, expect, afterEach } from 'vitest';
import {
  v2ValueToLocalized,
  normalizeAnnotationList,
  normalizeAnnotationResources,
  normalizeAnnotationPages,
  expandAnnotations,
  adapterFor,
  registerAnnotationAdapter,
  ANNOTATION_ADAPTERS,
  isContentSearchResponse,
  manifestCanvases,
  manifestLinks,
  refId,
  type AnnotationAdapter,
} from './annotationNormalizer';
import {
  searchV1,
  searchV1Empty,
  searchV2,
  searchV2Empty,
  plainAnnotationPage,
} from '../test/fixtures/contentSearch';
import { getLocalizedString } from './localization';
import characterizations from '../test/fixtures/annotations/manuspectrum-characterizations-page.json';
import analyses from '../test/fixtures/annotations/manuspectrum-analyses-page.json';
import type { AnnotationBody, AnnotationTarget } from '../types/iiif';

const firstBody = (body: AnnotationBody | AnnotationBody[]): AnnotationBody =>
  Array.isArray(body) ? body[0] : body;

describe('mapBody — IIIF Auth service preservation (Phase 1b)', () => {
  const authService = {
    '@id': 'https://auth.museum/login',
    profile: 'http://iiif.io/api/auth/1/login',
    service: [{ '@id': 'https://auth.museum/token', profile: 'http://iiif.io/api/auth/1/token' }],
  };

  it('preserves a declared `service` on a v2 dctypes:Dataset body', () => {
    const [anno] = normalizeAnnotationList({
      '@type': 'sc:AnnotationList',
      '@id': 'list-1',
      resources: [
        {
          '@type': 'oa:Annotation',
          '@id': 'anno-1',
          on: 'canvas-1#xywh=0,0,1,1',
          resource: {
            '@id': 'https://data.lab/d.csv',
            '@type': 'dctypes:Dataset',
            format: 'text/csv',
            service: authService,
          },
        },
      ],
    });
    expect(firstBody(anno.body).service).toEqual(authService);
  });

  it('preserves `service` on a Dataset recognized via the MIME heuristic (no @type)', () => {
    const [anno] = normalizeAnnotationList({
      '@type': 'sc:AnnotationList',
      '@id': 'list-1',
      resources: [
        {
          '@type': 'oa:Annotation',
          '@id': 'anno-1',
          on: 'canvas-1#xywh=0,0,1,1',
          resource: { '@id': 'https://data.lab/d.csv', format: 'text/csv', service: authService },
        },
      ],
    });
    expect(firstBody(anno.body).service).toEqual(authService);
  });

  it('preserves a declared `service` on a v3 Dataset body', () => {
    const [anno] = normalizeAnnotationList({
      type: 'AnnotationPage',
      items: [
        {
          id: 'anno-1',
          type: 'Annotation',
          target: 'canvas-1',
          body: { type: 'Dataset', id: 'https://data.lab/d.csv', format: 'text/csv', service: authService },
        },
      ],
    });
    expect(firstBody(anno.body).service).toEqual(authService);
  });
});

describe('adapterFor — registry recognition', () => {
  it('selects the Presentation 3 adapter for items[] or AnnotationPage', () => {
    expect(adapterFor({ items: [] })?.name).toBe('iiif-presentation-3');
    expect(adapterFor({ type: 'AnnotationPage' })?.name).toBe('iiif-presentation-3');
  });

  it('selects the Presentation 2 adapter for resources[] or sc:AnnotationList', () => {
    expect(adapterFor({ resources: [] })?.name).toBe('iiif-presentation-2');
    expect(adapterFor({ '@type': 'sc:AnnotationList' })?.name).toBe('iiif-presentation-2');
  });

  it('prefers @context to declare the version (string or array)', () => {
    // v2 list recognized by its Presentation 2 @context (the authoritative cue).
    expect(adapterFor({ '@context': 'http://iiif.io/api/presentation/2/context.json' })?.name)
      .toBe('iiif-presentation-2');
    // v3 page recognized by the W3C Web Annotation @context.
    expect(adapterFor({ '@context': 'http://www.w3.org/ns/anno.jsonld' })?.name)
      .toBe('iiif-presentation-3');
    // v3 recognized by the Presentation 3 @context, including the array form.
    expect(adapterFor({ '@context': ['http://iiif.io/api/presentation/3/context.json'] })?.name)
      .toBe('iiif-presentation-3');
  });

  it('returns undefined for an unrecognized / non-object container', () => {
    expect(adapterFor({ something: 'else' })).toBeUndefined();
    expect(adapterFor(null)).toBeUndefined();
    expect(adapterFor(42)).toBeUndefined();
  });
});

describe('v2ValueToLocalized', () => {
  it('passes plain strings through', () => {
    expect(v2ValueToLocalized('hello')).toBe('hello');
  });

  it('converts a single {@value,@language}', () => {
    const loc = v2ValueToLocalized({ '@value': 'XRF point 1', '@language': 'en' });
    expect(loc).toEqual({ en: ['XRF point 1'] });
    expect(getLocalizedString(loc as Record<string, string[]>)).toBe('XRF point 1');
  });

  it('uses "none" when no @language', () => {
    expect(v2ValueToLocalized({ '@value': 'x' })).toEqual({ none: ['x'] });
  });

  it('merges an array of value forms', () => {
    const loc = v2ValueToLocalized([
      { '@value': 'XRF point 1', '@language': 'en' },
      { '@value': 'Point XRF 1', '@language': 'fr' },
    ]);
    expect(loc).toEqual({ en: ['XRF point 1'], fr: ['Point XRF 1'] });
    expect(getLocalizedString(loc as Record<string, string[]>, ['fr'])).toBe('Point XRF 1');
  });

  it('keeps bare strings in an array (IIIF 2.1 string array)', () => {
    const loc = v2ValueToLocalized(['CNRS', 'MNHN']);
    expect(loc).toEqual({ none: ['CNRS', 'MNHN'] });
    expect(getLocalizedString(loc as Record<string, string[]>)).toBe('CNRS');
  });

  it('handles a mixed array of strings and {@value,@language} objects', () => {
    const loc = v2ValueToLocalized(['CNRS', { '@value': 'Centre', '@language': 'fr' }]);
    expect(loc).toEqual({ none: ['CNRS'], fr: ['Centre'] });
  });

  it('returns undefined for undefined', () => {
    expect(v2ValueToLocalized(undefined)).toBeUndefined();
  });
});

describe('normalizeAnnotationList — v3 passthrough', () => {
  it('keeps v3 annotations ~unchanged, keyed by id downstream', () => {
    const page = {
      type: 'AnnotationPage',
      items: [
        {
          id: 'anno-1',
          type: 'Annotation',
          motivation: 'commenting',
          body: { type: 'Dataset', id: 'd1', format: 'text/csv' },
          target: { type: 'SpecificResource', source: 'c1', selector: { type: 'FragmentSelector', value: 'xywh=1,2,3,4' } },
        },
      ],
    };
    const result = normalizeAnnotationList(page);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('anno-1');
    expect(result[0].type).toBe('Annotation');
    expect(firstBody(result[0].body)).toMatchObject({ type: 'Dataset', id: 'd1', format: 'text/csv' });
  });
});

describe('normalizeAnnotationList — v2 list', () => {
  const v2List = {
    '@type': 'sc:AnnotationList',
    '@id': 'list-1',
    label: 'Page 10',
    resources: [
      {
        '@id': 'anno-a',
        '@type': 'oa:Annotation',
        motivation: 'oa:commenting',
        on: 'https://iiif.unicaen.fr/AVRANCHES_MS059_0010.tif#xywh=1345,2656,1,1',
        resource: { '@id': 'd-csv', '@type': 'dctypes:Dataset', format: 'text/csv' },
        label: 'CSV point',
      },
    ],
  };

  it('keys by @id and sets type Annotation', () => {
    const result = normalizeAnnotationList(v2List);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('anno-a');
    expect(result[0].type).toBe('Annotation');
    expect(result[0].motivation).toBe('commenting');
  });
});

describe('normalizeAnnotationList — body mapping', () => {
  const wrap = (resource: unknown) => ({
    resources: [{ '@id': 'a', '@type': 'oa:Annotation', on: 'c#xywh=0,0,1,1', resource }],
  });
  const bodyOf = (resource: unknown) => firstBody(normalizeAnnotationList(wrap(resource))[0].body);

  it('oa:Choice → Choice with default and alternatives as items', () => {
    const b = bodyOf({
      '@type': 'oa:Choice',
      default: { '@type': 'cnt:ContentAsText', chars: 'Hello', language: 'en' },
      item: [{ '@type': 'cnt:ContentAsText', chars: 'Bonjour', language: 'fr' }],
    }) as { type: string; items: Array<{ value: string }> };
    expect(b.type).toBe('Choice');
    expect(b.items.map((i) => i.value)).toEqual(['Hello', 'Bonjour']);
  });

  it('dctypes:Dataset + text/csv → Dataset, format preserved', () => {
    expect(bodyOf({ '@id': 'x', '@type': 'dctypes:Dataset', format: 'text/csv' })).toMatchObject({
      type: 'Dataset', id: 'x', format: 'text/csv',
    });
  });

  it('text/txt → normalized to text/plain', () => {
    expect(bodyOf({ '@id': 'x', '@type': 'dctypes:Dataset', format: 'text/txt' })).toMatchObject({
      type: 'Dataset', format: 'text/plain',
    });
  });

  it('application/octet-stream stays Dataset, format preserved', () => {
    expect(bodyOf({ '@id': 'x', '@type': 'dctypes:Dataset', format: 'application/octet-stream' })).toMatchObject({
      type: 'Dataset', format: 'application/octet-stream',
    });
  });

  it('dctypes:Dataset with missing format still → Dataset', () => {
    expect(bodyOf({ '@id': 'x', '@type': 'dctypes:Dataset' })).toMatchObject({ type: 'Dataset', id: 'x' });
  });

  it('cnt:ContentAsText + chars → TextualBody (no @id)', () => {
    expect(bodyOf({ '@type': 'cnt:ContentAsText', chars: 'some text', format: 'text/plain' })).toMatchObject({
      type: 'TextualBody', value: 'some text', format: 'text/plain',
    });
  });

  it('chars present without @type → TextualBody', () => {
    expect(bodyOf({ chars: 'inline' })).toMatchObject({ type: 'TextualBody', value: 'inline' });
  });

  it('sc:Manifest → Manifest', () => {
    expect(bodyOf({ '@id': 'm', '@type': 'sc:Manifest', format: 'application/ld+json' })).toMatchObject({
      type: 'Manifest', id: 'm',
    });
  });

  it('application/ld+json without @type → Manifest', () => {
    expect(bodyOf({ '@id': 'm', format: 'application/ld+json' })).toMatchObject({ type: 'Manifest', id: 'm' });
  });

  it('bare v3 @type passes through', () => {
    expect(bodyOf({ '@id': 'd', '@type': 'Dataset', format: 'text/csv' })).toMatchObject({
      type: 'Dataset', id: 'd', format: 'text/csv',
    });
  });

  it('unknown namespaced @type → prefix stripped, no throw', () => {
    expect(() => bodyOf({ '@id': 'u', '@type': 'foo:Bar' })).not.toThrow();
    expect(bodyOf({ '@id': 'u', '@type': 'foo:Bar' })).toMatchObject({ type: 'Bar', id: 'u' });
  });

  it('multi-body array → body array', () => {
    const result = normalizeAnnotationList({
      resources: [{
        '@id': 'a', '@type': 'oa:Annotation', on: 'c#xywh=0,0,1,1',
        resource: [
          { '@id': 'd', '@type': 'dctypes:Dataset', format: 'text/csv' },
          { '@type': 'cnt:ContentAsText', chars: 'note' },
        ],
      }],
    });
    const body = result[0].body;
    expect(Array.isArray(body)).toBe(true);
    expect(body).toHaveLength(2);
    expect((body as AnnotationBody[])[0].type).toBe('Dataset');
    expect((body as AnnotationBody[])[1].type).toBe('TextualBody');
  });
});

describe('normalizeAnnotationList — target mapping', () => {
  const targetOf = (on: unknown): AnnotationTarget | string => {
    const r = normalizeAnnotationList({
      resources: [{ '@id': 'a', '@type': 'oa:Annotation', on, resource: { chars: 'x' } }],
    });
    return r[0].target;
  };

  it('string with #xywh → SpecificResource + FragmentSelector', () => {
    const t = targetOf('https://host/img.tif#xywh=1345,2656,1,1') as AnnotationTarget;
    expect(t).toMatchObject({
      type: 'SpecificResource',
      source: 'https://host/img.tif',
      selector: { type: 'FragmentSelector', value: 'xywh=1345,2656,1,1' },
    });
  });

  it('string without fragment → returned as-is', () => {
    expect(targetOf('https://host/img.tif')).toBe('https://host/img.tif');
  });

  it('object form → SpecificResource from full + selector value', () => {
    const t = targetOf({
      full: 'https://host/canvas',
      selector: { '@type': 'oa:FragmentSelector', value: 'xywh=10,20,30,40' },
    }) as AnnotationTarget;
    expect(t).toMatchObject({
      type: 'SpecificResource',
      source: 'https://host/canvas',
      selector: { type: 'FragmentSelector', value: 'xywh=10,20,30,40' },
    });
  });

  it('object form falls back to selector chars', () => {
    const t = targetOf({
      full: 'https://host/canvas',
      selector: { chars: 'xywh=1,2,3,4' },
    }) as AnnotationTarget;
    expect((t.selector as { value: string }).value).toBe('xywh=1,2,3,4');
  });
});

describe('normalizeAnnotationList — seeAlso', () => {
  const seeAlsoOf = (seeAlso: unknown) =>
    normalizeAnnotationList({
      resources: [{ '@id': 'a', '@type': 'oa:Annotation', on: 'c#xywh=0,0,1,1', resource: { chars: 'x' }, seeAlso }],
    })[0].seeAlso;

  it('string @id → id string', () => {
    const sa = seeAlsoOf({ '@id': 'https://x/report.html', '@type': 'dctypes:Text', format: 'text/html', label: 'Report' });
    const entry = Array.isArray(sa) ? sa[0] : sa;
    expect(entry?.id).toBe('https://x/report.html');
    expect(entry?.format).toBe('text/html');
  });

  it('object @id { url, url_label } preserved, NOT stringified', () => {
    const sa = seeAlsoOf({ '@id': { url: 'https://doi.org/10.x', url_label: 'Citation' }, format: 'text/html' });
    const entry = Array.isArray(sa) ? sa[0] : sa;
    expect(entry?.id).toEqual({ url: 'https://doi.org/10.x', url_label: 'Citation' });
    expect(JSON.stringify(entry?.id)).not.toContain('[object Object]');
  });
});

describe('normalizeAnnotationList — homepage and rendering', () => {
  it('v2 related → homepage and rendering → rendering, converted like seeAlso', () => {
    const [ann] = normalizeAnnotationList({
      resources: [
        {
          '@id': 'a',
          '@type': 'oa:Annotation',
          on: 'c#xywh=0,0,1,1',
          resource: { chars: 'x' },
          related: { '@id': 'https://x/report', '@type': 'dctypes:Text', format: 'text/html', label: 'Report' },
          rendering: [{ '@id': 'https://x/raw', format: 'application/octet-stream', label: 'Raw' }],
        },
      ],
    });
    expect(ann.homepage).toEqual({ id: 'https://x/report', type: 'dctypes:Text', format: 'text/html', label: { none: ['Report'] } });
    expect(ann.rendering).toEqual([{ id: 'https://x/raw', format: 'application/octet-stream', label: { none: ['Raw'] } }]);
    expect(ann.seeAlso).toBeUndefined();
  });

  it('v3 homepage and rendering pass through unchanged', () => {
    const homepage = [{ id: 'https://x/report', type: 'Text', format: 'text/html', label: { en: ['R'] } }];
    const rendering = [{ id: 'https://x/raw', type: 'Dataset', label: { en: ['Raw'] } }];
    const [ann] = normalizeAnnotationList({
      '@context': 'http://iiif.io/api/presentation/3/context.json',
      type: 'AnnotationPage',
      items: [{ id: 'a', type: 'Annotation', body: { type: 'TextualBody', value: 'x' }, target: 'c', homepage, rendering }],
    });
    expect(ann.homepage).toEqual(homepage);
    expect(ann.rendering).toEqual(rendering);
  });
});

describe('normalizeAnnotationList — localized values resolvable downstream', () => {
  it('handles {@value,@language} label and metadata', () => {
    const result = normalizeAnnotationList({
      resources: [{
        '@id': 'a', '@type': 'oa:Annotation', on: 'c#xywh=0,0,1,1', resource: { chars: 'x' },
        label: [{ '@value': 'XRF point 1', '@language': 'en' }, { '@value': 'Point XRF 1', '@language': 'fr' }],
        metadata: [{ label: { '@value': 'Technique', '@language': 'en' }, value: 'XRF' }],
      }],
    });
    expect(getLocalizedString(result[0].label)).toBe('XRF point 1');
    expect(getLocalizedString(result[0].metadata![0].label)).toBe('Technique');
    expect(getLocalizedString(result[0].metadata![0].value)).toBe('XRF');
  });

  it('handles plain-string labels and metadata', () => {
    const result = normalizeAnnotationList({
      resources: [{
        '@id': 'a', '@type': 'oa:Annotation', on: 'c#xywh=0,0,1,1', resource: { chars: 'x' },
        label: 'Plain label',
        metadata: [{ label: 'Author', value: 'Jane Doe' }],
      }],
    });
    expect(getLocalizedString(result[0].label)).toBe('Plain label');
    expect(getLocalizedString(result[0].metadata![0].value)).toBe('Jane Doe');
  });
});

describe('normalizeAnnotationResources', () => {
  it('returns {} for missing / null / non-object input', () => {
    expect(normalizeAnnotationResources(undefined)).toEqual({});
    expect(normalizeAnnotationResources(null as unknown as undefined)).toEqual({});
    expect(normalizeAnnotationResources({})).toEqual({});
  });

  it('indexes an annotation whose id is __proto__ as a plain entry', () => {
    const map = normalizeAnnotationResources({
      c1: { json: { type: 'AnnotationPage', items: [{ id: '__proto__', type: 'Annotation', target: 'c' }] } },
    });
    expect(Object.keys(map)).toEqual(['__proto__']);
    expect(Object.getPrototypeOf(map)).toBeNull();
    expect((map as Record<string, unknown>).toString).toBeUndefined();
  });

  it('skips canvases with missing json without throwing', () => {
    expect(normalizeAnnotationResources({ c1: {}, c2: { json: null } })).toEqual({});
  });

  it('merges a v2 list and a v3 page under the same canvas', () => {
    const map = normalizeAnnotationResources({
      v2canvas: {
        json: {
          '@type': 'sc:AnnotationList',
          resources: [{ '@id': 'v2-1', '@type': 'oa:Annotation', on: 'c#xywh=0,0,1,1', resource: { chars: 'x' } }],
        },
      },
      v3canvas: {
        json: {
          type: 'AnnotationPage',
          items: [{ id: 'v3-1', type: 'Annotation', body: { type: 'TextualBody', value: 'y' }, target: 'c' }],
        },
      },
    });
    expect(Object.keys(map).sort()).toEqual(['v2-1', 'v3-1']);
    expect(map['v2-1'].type).toBe('Annotation');
    expect(map['v3-1'].type).toBe('Annotation');
  });

  it('keeps all four duplicate-@id annotations (none dropped)', () => {
    const sameId = (xywh: string) => ({
      '@id': 'e6438d16-micro-imaging',
      '@type': 'oa:Annotation',
      on: `https://host/img.tif#xywh=${xywh}`,
      resource: { '@id': 'd', '@type': 'dctypes:Dataset', format: 'application/octet-stream' },
      label: 'Micro Imaging',
    });
    const map = normalizeAnnotationResources({
      c1: {
        json: {
          '@type': 'sc:AnnotationList',
          resources: [
            sameId('100,100,10,10'),
            sameId('200,200,10,10'),
            sameId('300,300,10,10'),
            sameId('400,400,10,10'),
          ],
        },
      },
    });
    // Same `#target-${index}` convention the postprocessor uses, so the panel's
    // keys line up with the ids Mirador renders on the canvas (none dropped).
    expect(Object.keys(map)).toHaveLength(4);
    expect(map['e6438d16-micro-imaging#target-0']).toBeDefined();
    expect(map['e6438d16-micro-imaging#target-1']).toBeDefined();
    expect(map['e6438d16-micro-imaging#target-2']).toBeDefined();
    expect(map['e6438d16-micro-imaging#target-3']).toBeDefined();
    // suffixed entries carry the suffixed id
    expect(map['e6438d16-micro-imaging#target-1'].id).toBe('e6438d16-micro-imaging#target-1');
  });
});

describe('expandAnnotations — shared id management', () => {
  const ann = (id: string, target: unknown): import('../types/iiif').AnnotationV3 =>
    ({ id, type: 'Annotation', body: { type: 'TextualBody', value: 'x' }, target } as import('../types/iiif').AnnotationV3);

  it('leaves single-target annotations untouched', () => {
    const input = [ann('a', 'c#xywh=0,0,1,1'), ann('b', 'c#xywh=1,1,1,1')];
    const out = expandAnnotations(input);
    expect(out.map((a) => a.id)).toEqual(['a', 'b']);
  });

  it('expands duplicate ids into 0-based #target-N (canvas convention)', () => {
    const out = expandAnnotations([ann('m', 't0'), ann('m', 't1'), ann('m', 't2')]);
    expect(out.map((a) => a.id)).toEqual(['m#target-0', 'm#target-1', 'm#target-2']);
  });

  it('is idempotent — re-expanding an already-expanded list is a no-op', () => {
    const once = expandAnnotations([ann('m', 't0'), ann('m', 't1')]);
    const twice = expandAnnotations(once);
    expect(twice.map((a) => a.id)).toEqual(once.map((a) => a.id));
    expect(twice).toEqual(once);
  });
});

describe('normalizeAnnotationList — robustness', () => {
  it('returns [] for null / garbage / empty resources, never throws', () => {
    expect(normalizeAnnotationList(null)).toEqual([]);
    expect(normalizeAnnotationList(42)).toEqual([]);
    expect(normalizeAnnotationList({ resources: [] })).toEqual([]);
    expect(normalizeAnnotationList({ items: [] })).toEqual([]);
    expect(() => normalizeAnnotationList({ resources: [null, 'junk', {}] })).not.toThrow();
  });

  it('drops annotations with no usable id', () => {
    expect(normalizeAnnotationList({ resources: [{ '@type': 'oa:Annotation', resource: { chars: 'x' } }] })).toEqual([]);
  });
});

describe('round-trip — v2 and equivalent v3 normalize to deep-equal (modulo id)', () => {
  it('produces the same normalized annotation', () => {
    const v2 = {
      '@type': 'sc:AnnotationList',
      '@id': 'list',
      resources: [
        {
          '@id': 'rt-v2',
          '@type': 'oa:Annotation',
          motivation: 'commenting',
          on: 'https://host/img.tif#xywh=10,20,30,40',
          resource: { '@id': 'd1', '@type': 'dctypes:Dataset', format: 'text/csv' },
          label: 'Point 1',
          metadata: [{ label: 'Technique', value: 'XRF' }],
          seeAlso: { '@id': 'https://host/report.html', '@type': 'dctypes:Text', format: 'text/html', label: 'Report' },
        },
      ],
    };
    const v3 = {
      type: 'AnnotationPage',
      items: [
        {
          id: 'rt-v3',
          type: 'Annotation',
          motivation: 'commenting',
          target: {
            type: 'SpecificResource',
            source: 'https://host/img.tif',
            selector: { type: 'FragmentSelector', value: 'xywh=10,20,30,40' },
          },
          body: { type: 'Dataset', id: 'd1', format: 'text/csv' },
          label: { none: ['Point 1'] },
          metadata: [{ label: { none: ['Technique'] }, value: { none: ['XRF'] } }],
          seeAlso: { id: 'https://host/report.html', type: 'dctypes:Text', format: 'text/html', label: { none: ['Report'] } },
        },
      ],
    };

    const stripId = (a: Record<string, unknown>) => {
      const rest = { ...a };
      delete rest.id;
      return rest;
    };
    const fromV2 = normalizeAnnotationList(v2)[0] as unknown as Record<string, unknown>;
    const fromV3 = normalizeAnnotationList(v3)[0] as unknown as Record<string, unknown>;

    expect(stripId(fromV2)).toEqual(stripId(fromV3));
  });
});

describe('registry extensibility — a future IIIF format via registerAnnotationAdapter', () => {
  afterEach(() => {
    // Restore the registry so the prepended fake adapter does not pollute other tests.
    ANNOTATION_ADAPTERS.shift();
  });

  it('reads a made-up Presentation 4 container into the normalized model with no code change', () => {
    // A deliberately different wire shape: container `annotationCollection`, ids `iri`,
    // bodies `resources2`, target `region`. None of these are known to the normalizer.
    const presentation4Adapter: AnnotationAdapter = {
      name: 'iiif-presentation-4-fake',
      matches: (page) => Array.isArray(page.annotationCollection),
      listAnnotations: (page) =>
        Array.isArray(page.annotationCollection) ? page.annotationCollection : [],
      id: (a) => (typeof a.iri === 'string' ? a.iri : undefined),
      motivation: (a) => a.purpose,
      bodies: (a) => (Array.isArray(a.resources2) ? a.resources2 : []),
      target: (a) => a.region,
      label: (a) => a.title,
      metadata: () => undefined,
      seeAlso: () => undefined,
    };
    registerAnnotationAdapter(presentation4Adapter);

    // Prepended adapter wins.
    expect(adapterFor({ annotationCollection: [] })?.name).toBe('iiif-presentation-4-fake');

    const result = normalizeAnnotationList({
      annotationCollection: [
        {
          iri: 'v4-anno-1',
          purpose: 'commenting',
          title: 'Future point',
          resources2: [{ type: 'TextualBody', value: 'A point' }],
          region: 'https://host/img.tif#xywh=10,20,1,1',
        },
      ],
    });

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('v4-anno-1');
    expect(result[0].type).toBe('Annotation');
    expect(result[0].motivation).toBe('commenting');
    expect(getLocalizedString(result[0].label)).toBe('Future point');
    expect(firstBody(result[0].body)).toMatchObject({ type: 'TextualBody', value: 'A point' });
    expect(result[0].target).toMatchObject({
      type: 'SpecificResource',
      source: 'https://host/img.tif',
      selector: { type: 'FragmentSelector', value: 'xywh=10,20,1,1' },
    });
  });
});

describe('isContentSearchResponse', () => {
  it('detects search/1 via its array @context (search/1 fragment)', () => {
    expect(isContentSearchResponse(searchV1)).toBe(true);
  });
  it('detects an empty search/1 with no hits and no ignored (array @context only)', () => {
    expect(isContentSearchResponse(searchV1Empty)).toBe(true);
  });
  it('detects search/2 via its @context (with and without items)', () => {
    expect(isContentSearchResponse(searchV2)).toBe(true);
    expect(isContentSearchResponse(searchV2Empty)).toBe(true);
  });
  it('detects via a hits array even without a search @context', () => {
    expect(
      isContentSearchResponse({
        '@context': 'http://iiif.io/api/presentation/2/context.json',
        hits: [],
      }),
    ).toBe(true);
  });
  it('detects via an `ignored` key', () => {
    expect(isContentSearchResponse({ type: 'AnnotationPage', items: [], ignored: [] })).toBe(true);
  });
  it('returns false for a normal Presentation-3 AnnotationPage (even one carrying partOf)', () => {
    expect(isContentSearchResponse(plainAnnotationPage)).toBe(false);
  });
  it('returns false for non-objects', () => {
    expect(isContentSearchResponse(null)).toBe(false);
    expect(isContentSearchResponse(undefined)).toBe(false);
    expect(isContentSearchResponse('x')).toBe(false);
  });
});

describe('normalizeAnnotationList — Composite / List / Independents (non-normative)', () => {
  const v2 = (resource: unknown) =>
    firstBody(
      normalizeAnnotationList({
        resources: [{ '@id': 'a', '@type': 'oa:Annotation', on: 'c#xywh=0,0,1,1', resource }],
      })[0].body
    ) as unknown as { type: string; items: Array<Record<string, unknown>>; [k: string]: unknown };
  const v3 = (body: unknown) =>
    firstBody(
      normalizeAnnotationList({
        '@context': 'http://iiif.io/api/presentation/3/context.json',
        type: 'AnnotationPage',
        id: 'p',
        items: [{ id: 'a', type: 'Annotation', motivation: 'classifying', body, target: 'c' }],
      })[0].body
    ) as unknown as { type: string; items: Array<Record<string, unknown>>; [k: string]: unknown };

  const material = (id: string) => ({ type: 'SpecificResource', source: id, purpose: 'classifying' });
  const level = { type: 'SpecificResource', source: 'https://x/high', purpose: 'assessing' };

  it('v3 Composite keeps items in order with their own purpose', () => {
    const b = v3({ type: 'Composite', id: 'comp', label: { en: ['Lead'] }, items: [material('https://x/lead'), level] });
    expect(b.type).toBe('Composite');
    expect(b.id).toBe('comp');
    expect(b.label).toEqual({ en: ['Lead'] });
    expect(b.items.map((i) => i.purpose)).toEqual(['classifying', 'assessing']);
  });

  it('v3 List and Independents are recognised', () => {
    expect(v3({ type: 'List', items: [material('a')] }).type).toBe('List');
    expect(v3({ type: 'Independents', items: [material('a')] }).type).toBe('Independents');
  });

  it('v2 oa:Composite with oa:item and oa:hasPurpose items', () => {
    const b = v2({
      '@type': 'oa:Composite',
      item: [
        { '@type': 'oa:SpecificResource', full: 'https://x/lead', 'oa:hasPurpose': 'oa:classifying' },
        { '@type': 'cnt:ContentAsText', chars: 'Highly reliable', purpose: 'oa:assessing' },
      ],
    });
    expect(b.type).toBe('Composite');
    expect(b.items[0]).toMatchObject({ type: 'SpecificResource', source: 'https://x/lead', purpose: 'classifying' });
    expect(b.items[1]).toMatchObject({ type: 'TextualBody', value: 'Highly reliable', purpose: 'assessing' });
  });

  it('v2 oa:List accepts a JSON-LD @list and an IRI-form type', () => {
    const b = v2({
      '@type': 'http://www.w3.org/ns/oa#List',
      item: { '@list': [{ '@type': 'cnt:ContentAsText', chars: 'one' }, { '@type': 'cnt:ContentAsText', chars: 'two' }] },
    });
    expect(b.type).toBe('List');
    expect(b.items.map((i) => i.value)).toEqual(['one', 'two']);
  });

  it('a single non-array item becomes a one-item list', () => {
    const b = v3({ type: 'Independents', items: material('a') });
    expect(b.items).toHaveLength(1);
  });

  it('v2-style items inside a v3 container are normalized', () => {
    const b = v3({ type: 'Composite', items: [{ '@type': 'cnt:ContentAsText', chars: 'hi' }] });
    expect(b.items[0]).toMatchObject({ type: 'TextualBody', value: 'hi' });
  });

  it('nested constructs and Choice are followed', () => {
    const b = v3({ type: 'List', items: [{ type: 'Composite', items: [material('a'), level] }] });
    expect(b.items[0]).toMatchObject({ type: 'Composite' });
    expect((b.items[0].items as unknown[]).length).toBe(2);
  });

  it('does not affect Choice or plain bodies', () => {
    expect(v2({ '@type': 'oa:Choice', default: { chars: 'a' }, item: [{ chars: 'b' }] }).type).toBe('Choice');
    expect(v3({ type: 'TextualBody', value: 'x' }).type).toBe('TextualBody');
  });

  describe('hostile input', () => {
    it('non-array, missing or junk items give an empty list without throwing', () => {
      for (const items of [undefined, null, 5, 'str', true, [null, 1, 'x', []]]) {
        const b = v3({ type: 'Composite', items });
        expect(b.type).toBe('Composite');
        expect(Array.isArray(b.items)).toBe(true);
        expect(b.items).toEqual([]);
      }
    });

    it('bounds nesting depth', () => {
      let deep: Record<string, unknown> = { type: 'TextualBody', value: 'leaf' };
      for (let i = 0; i < 200; i++) deep = { type: 'Composite', items: [deep] };
      let cur: { items?: Array<Record<string, unknown>> } | undefined = v3(deep);
      let levels = 0;
      while (cur?.items?.length) {
        levels++;
        cur = cur.items[0] as typeof cur;
      }
      expect(levels).toBeLessThanOrEqual(5);
    });

    it('bounds the number of items', () => {
      const items = Array.from({ length: 5000 }, () => ({ type: 'TextualBody', value: 'x' }));
      expect(v3({ type: 'List', items }).items.length).toBeLessThanOrEqual(500);
    });

    it('a __proto__ key is not copied and a non-string purpose is dropped', () => {
      const b = v3(JSON.parse('{"type":"Composite","__proto__":{"polluted":1},"purpose":{"x":1},"items":[]}'));
      expect(b.purpose).toBeUndefined();
      expect(Object.prototype.hasOwnProperty.call(b, '__proto__')).toBe(false);
      expect(Object.getPrototypeOf(b)).toBe(Object.prototype);
      expect(b.polluted).toBeUndefined();
    });
  });

  describe('construct label and extra properties', () => {
    it('keeps a plain-string label (v2 and v3)', () => {
      expect(v2({ '@type': 'oa:Composite', label: 'Lead white', item: [] }).label).toEqual({ none: ['Lead white'] });
      expect(v3({ type: 'Composite', label: 'Lead', items: [] }).label).toEqual({ none: ['Lead'] });
    });

    it('keeps a language map label and drops an empty one', () => {
      expect(v3({ type: 'List', label: { en: ['A'] }, items: [] }).label).toEqual({ en: ['A'] });
      expect(v3({ type: 'List', label: '', items: [] }).label).toBeUndefined();
    });

    it('keeps other v3 properties of the construct', () => {
      const b = v3({ type: 'Composite', creator: 'x', rights: 'r', items: [] });
      expect(b).toMatchObject({ type: 'Composite', creator: 'x', rights: 'r', items: [] });
    });
  });
});

describe('normalizeAnnotationPages', () => {
  it('lists pages in order with label and annotation ids, for v3 and v2', () => {
    const v2 = {
      '@context': 'http://iiif.io/api/presentation/2/context.json',
      '@id': 'list-1',
      '@type': 'sc:AnnotationList',
      label: 'Plain list',
      resources: [{ '@id': 'a1', '@type': 'oa:Annotation', resource: { '@type': 'cnt:ContentAsText', chars: 'x' }, on: 'https://example.org/canvas/1' }],
    };
    const pages = normalizeAnnotationPages({ p3: { json: characterizations }, p2: { json: v2 }, none: {} });
    expect(pages.map((p) => p.id)).toEqual(['p3', 'p2']);
    expect(pages[0].annotationIds).toHaveLength(2);
    expect(pages[1]).toMatchObject({ label: { none: ['Plain list'] }, annotationIds: ['a1'] });
    expect(normalizeAnnotationPages(undefined)).toEqual([]);
  });

  it('ignores non-string label members instead of throwing', () => {
    const pageOf = (label: unknown) =>
      normalizeAnnotationPages({ p: { json: { ...analyses, label } } })[0];
    expect(pageOf({ en: [null, 5] }).label).toBeUndefined();
    expect(pageOf({ en: [5, 'A'] }).label).toEqual({ en: [5, 'A'] });
  });

  it('keeps every expanded target of an id repeated on two pages on the first page', () => {
    const ann = (target: string) => ({
      id: 'd',
      type: 'Annotation',
      motivation: 'commenting',
      body: { type: 'TextualBody', value: 'x' },
      target,
    });
    const page = (id: string, label: string, items: unknown[]) => ({
      id,
      type: 'AnnotationPage',
      label: { en: [label] },
      items,
    });
    const T = 'https://example.org/canvas/1#xywh=';
    const pages = normalizeAnnotationPages({
      p1: { json: page('p1', 'One', [ann(T + '1,1,5,5'), { ...ann(T + '1,1,5,5'), id: 'a' }]) },
      p2: { json: page('p2', 'Two', [ann(T + '9,9,5,5'), { ...ann(T + '1,1,5,5'), id: 'b' }]) },
    });
    expect(pages.map((p) => p.annotationIds)).toEqual([['d#target-0', 'd#target-1', 'a'], ['b']]);
  });

  it('drops a blank label', () => {
    const [page] = normalizeAnnotationPages({ p: { json: { ...analyses, label: { en: [' '] } } } });
    expect(page.label).toBeUndefined();
  });
});

describe('normalizer keeps link language', () => {
  it('keeps `language` on v2 related (as homepage)', () => {
    const [a] = normalizeAnnotationList({
      '@type': 'sc:AnnotationList',
      resources: [{ '@type': 'oa:Annotation', '@id': 'a', on: 'c', resource: { '@type': 'cnt:ContentAsText', chars: 'x' }, related: [{ '@id': 'https://x.org/fr', language: 'fr' }] }],
    });
    expect((a.homepage as Array<{ language?: string }>)[0].language).toBe('fr');
  });
  it('keeps `language` on v3 homepage entries', () => {
    const [a] = normalizeAnnotationList({
      type: 'AnnotationPage',
      items: [{ id: 'a', type: 'Annotation', target: 'c', body: { type: 'TextualBody', value: 'x' }, homepage: [{ id: 'https://x.org/fr', type: 'Text', language: ['fr'] }] }],
    });
    expect((a.homepage as Array<{ language?: string[] }>)[0].language).toEqual(['fr']);
  });
});

describe('manifestCanvases', () => {
  it('reads Presentation 3 and 2 canvases', () => {
    const v3 = { items: [{ id: 'c1', label: { en: ['one'] }, width: 1, height: 2 }, 'junk', { type: 'Canvas' }] };
    expect(manifestCanvases(v3)).toEqual([{ id: 'c1', label: { en: ['one'] }, width: 1, height: 2 }]);
    const v2 = { sequences: [{ canvases: [{ '@id': 'c1', label: 'one', width: 10, height: 20 }] }] };
    expect(manifestCanvases(v2)).toEqual([{ id: 'c1', label: 'one', width: 10, height: 20 }]);
    expect(manifestCanvases(undefined)).toEqual([]);
  });

  it('caches per manifest object', () => {
    const m = { items: [{ id: 'c1' }] };
    expect(manifestCanvases(m)).toBe(manifestCanvases(m));
  });
});

describe('refId', () => {
  it('reads `@id` or `id` from an object, or a string as is', () => {
    expect(refId({ id: 'a' })).toBe('a');
    expect(refId({ '@id': 'b' })).toBe('b');
    expect(refId('c')).toBe('c');
    expect(refId({ id: 3 })).toBeUndefined();
    expect(refId(null)).toBeUndefined();
  });

  it('falls back to `id` when `@id` is not a string', () => {
    expect(refId({ '@id': { nested: true }, id: 'a' })).toBe('a');
    expect(refId({ '@id': 'b', id: 'a' })).toBe('b');
  });
});

describe('manifestLinks', () => {
  it('returns object entries as an array, from a single value or a list', () => {
    expect(manifestLinks({ homepage: { id: 'a' } }, 'homepage')).toEqual([{ id: 'a' }]);
    expect(manifestLinks({ related: [{ '@id': 'r' }, 'str', null] }, 'related')).toEqual([{ '@id': 'r' }]);
  });
  it('is empty for a missing property or a non-object manifest', () => {
    expect(manifestLinks({}, 'seeAlso')).toEqual([]);
    expect(manifestLinks(null, 'rendering')).toEqual([]);
  });
});
