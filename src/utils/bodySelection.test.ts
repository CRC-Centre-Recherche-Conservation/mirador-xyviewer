import { describe, it, expect } from 'vitest';
import { selectLanguageVariants, pickChoiceItem } from './bodySelection';
import { normalizeAnnotationList } from './annotationNormalizer';
import type { AnnotationBody } from '../types/iiif';

const v3Bodies: AnnotationBody[] = [
  { type: 'TextualBody', value: 'Lead white', language: 'en', purpose: 'describing', format: 'text/plain' },
  { type: 'TextualBody', value: 'Blanc de plomb', language: 'fr', purpose: 'describing', format: 'text/plain' },
];

function v2Bodies(): AnnotationBody[] {
  const list = {
    '@context': 'http://iiif.io/api/presentation/2/context.json',
    '@id': 'https://iiif.example.org/list/1',
    '@type': 'sc:AnnotationList',
    resources: [
      {
        '@id': 'https://iiif.example.org/anno/1',
        '@type': 'oa:Annotation',
        motivation: 'oa:describing',
        on: 'https://iiif.example.org/canvas/1#xywh=0,0,10,10',
        resource: [
          { '@type': 'cnt:ContentAsText', chars: 'Lead white', language: 'en', format: 'text/plain' },
          { '@type': 'cnt:ContentAsText', chars: 'Blanc de plomb', language: 'fr', format: 'text/plain' },
        ],
      },
    ],
  };
  const [anno] = normalizeAnnotationList(list);
  return ([] as AnnotationBody[]).concat(anno.body as AnnotationBody | AnnotationBody[]);
}

describe('selectLanguageVariants', () => {
  it('treats a "__proto__" language as an ordinary variant', () => {
    const mk = (value: string, language: string) =>
      ({ type: 'TextualBody', value, language, purpose: 'describing' }) as AnnotationBody;
    const bodies = [mk('a', '__proto__'), mk('b', 'fr'), mk('c', 'en')];
    expect(selectLanguageVariants(bodies, ['__proto__'])).toEqual([bodies[0]]);
  });

  it('keeps texts in different languages when no purpose says they are the same text', () => {
    const bodies: AnnotationBody[] = [
      { type: 'TextualBody', value: 'Incipit', language: 'la' },
      { type: 'TextualBody', value: 'Commentaire', language: 'fr' },
    ];
    expect(selectLanguageVariants(bodies, ['fr'])).toEqual(bodies);
    expect(selectLanguageVariants(v2Bodies(), ['fr'])).toHaveLength(2);
  });

  it('keeps only the reader language', () => {
    const bodies = v3Bodies;
    expect(bodies).toHaveLength(2);
    const fr = selectLanguageVariants(bodies, ['fr', 'none']);
    expect(fr.map((b) => (b as { value: string }).value)).toEqual(['Blanc de plomb']);
    const en = selectLanguageVariants(bodies, ['en', 'none']);
    expect(en.map((b) => (b as { value: string }).value)).toEqual(['Lead white']);
  });

  it('matches regional preferences (fr-CA -> fr)', () => {
    expect(selectLanguageVariants(v3Bodies, ['fr-CA'])).toHaveLength(1);
  });

  it('keeps bodies without a language and preserves order', () => {
    const bodies: AnnotationBody[] = [
      { type: 'TextualBody', value: 'first' },
      v3Bodies[0],
      { type: 'Manifest', id: 'https://iiif.example.org/m.json' },
      v3Bodies[1],
      { type: 'TextualBody', value: 'last' },
    ];
    const out = selectLanguageVariants(bodies, ['fr']);
    expect(out.map((b) => (b as { value?: string }).value ?? b.type)).toEqual([
      'first',
      'Manifest',
      'Blanc de plomb',
      'last',
    ]);
  });

  it('does not merge bodies with different purpose or format', () => {
    const bodies: AnnotationBody[] = [
      { type: 'TextualBody', value: 'tag', language: 'en', purpose: 'tagging' },
      { type: 'TextualBody', value: 'note fr', language: 'fr', purpose: 'describing' },
      { type: 'TextualBody', value: '<b>x</b>', language: 'en', purpose: 'describing', format: 'text/html' },
    ];
    expect(selectLanguageVariants(bodies, ['fr'])).toHaveLength(3);
  });

  it('keeps a lone language and keeps all bodies of the chosen language', () => {
    const lone: AnnotationBody[] = [{ type: 'TextualBody', value: 'solo', language: 'de' }];
    expect(selectLanguageVariants(lone, ['fr'])).toEqual(lone);
    const twoFr: AnnotationBody[] = [...v3Bodies, { ...v3Bodies[1], value: 'Autre' } as AnnotationBody];
    expect(selectLanguageVariants(twoFr, ['fr'])).toHaveLength(2);
  });
});

describe('pickChoiceItem', () => {
  const text = (value: string, language?: string): AnnotationBody => ({ type: 'TextualBody', value, language });

  it('matches array-valued languages and ignores non-string ones', () => {
    const items = [
      { type: 'TextualBody', value: 'num', language: 7 },
      { type: 'TextualBody', value: 'Hallo', language: ['de'] },
      { type: 'TextualBody', value: 'Bonjour', language: ['en', 'fr'] },
    ] as unknown as AnnotationBody[];
    expect(pickChoiceItem({ type: 'Choice', items }, ['fr'])).toBe(items[2]);
  });

  it('pickChoiceItem copes with empty items and a "__proto__" language', () => {
    expect(pickChoiceItem({ type: 'Choice', items: [] }, ['en'])).toBeUndefined();
    const items = [text('a', 'en'), text('b', '__proto__')];
    expect(pickChoiceItem({ type: 'Choice', items }, ['en'])).toBe(items[0]);
  });
});
