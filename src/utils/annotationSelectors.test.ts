import { describe, it, expect } from 'vitest';
import { AnnotationItem } from 'mirador';
import {
  createCircleSvgSelector,
  isCssColour,
  markerBounds,
  normalizeTargetSelector,
  parseXYWH,
  pointOf,
  sanitizeAreaStyle,
  svgBounds,
} from './annotationSelectors';
import { transformPointAnnotations } from './annotationTransformer';
import { normalizeAnnotationResources } from './annotationNormalizer';
import v3Annotations from '../test/fixtures/annotations/v3-annotation-page.json';

const SRC = 'https://iiif.example.org/canvas/1';
const ann = (selector: unknown) => ({
  id: 'a',
  type: 'Annotation',
  target: { type: 'SpecificResource', source: SRC, selector },
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const run = (selector: unknown): any => {
  const a = ann(selector);
  normalizeTargetSelector(a);
  return a;
};
// Mirador's AnnotationItem is untyped JS; read its getters loosely.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const item = (a: unknown): any => new AnnotationItem(a as any);

// Unstyled producer marker path, and the plugin's own (styled) form of it.
const CIRCLE =
  '<svg xmlns="http://www.w3.org/2000/svg"><path d="M 10 88 A 12 12 0 1 1 10 112 A 12 12 0 1 1 10 88"/></svg>';
const STYLED = createCircleSvgSelector(10, 100).value as string;

describe('parseXYWH', () => {
  it('reads integers, decimals, pixel: and combined fragments', () => {
    expect(parseXYWH('xywh=1,2,3,4')).toEqual({ x: 1, y: 2, w: 3, h: 4 });
    expect(parseXYWH('xywh=1.5,2,3.25,4')).toEqual({ x: 1.5, y: 2, w: 3.25, h: 4 });
    expect(parseXYWH('xywh=pixel:1,2,3,4')).toEqual({ x: 1, y: 2, w: 3, h: 4 });
    expect(parseXYWH('t=5,10&xywh=1,2,3,4')).toEqual({ x: 1, y: 2, w: 3, h: 4 });
  });
  it('rejects percent:, temporal-only and malformed values', () => {
    expect(parseXYWH('xywh=percent:1,2,3,4')).toBeNull();
    expect(parseXYWH('t=5,10')).toBeNull();
    expect(parseXYWH('xywh=a,b,c,d')).toBeNull();
    expect(parseXYWH(undefined as unknown as string)).toBeNull();
  });
});

describe('normalizeTargetSelector', () => {
  it('turns a single tiny xywh into a circle Mirador reads as an svgSelector', () => {
    const a = run({ type: 'FragmentSelector', value: 'xywh=100,200,1,1' });
    expect(a.target.selector.type).toBe('SvgSelector');
    expect(item(a).svgSelector.value).toContain('<path');
  });

  it('leaves a regular xywh alone and Mirador reads it', () => {
    const a = run({ type: 'FragmentSelector', value: 'xywh=10,20,300,400' });
    expect(a.target.selector).toEqual({ type: 'FragmentSelector', value: 'xywh=10,20,300,400' });
    expect(item(a).fragmentSelector).toEqual([10, 20, 300, 400]);
  });

  it('appends a circle to a PointSelector-only target (single or array)', () => {
    for (const sel of [
      { type: 'PointSelector', x: 10, y: 100 },
      [{ type: 'PointSelector', x: 10, y: 100 }],
    ]) {
      const a = run(sel);
      expect(a.target.selector).toHaveLength(2);
      expect(a.target.selector[0].type).toBe('PointSelector');
      expect(item(a).svgSelector.value).toBe(
        (a.target.selector[1] as { value: string }).value
      );
      expect(item(a).svgSelector.value).toContain('M 10 88');
    }
  });

  it('ignores a PointSelector without usable coordinates (temporal point)', () => {
    const sel = [{ type: 'PointSelector', t: 12 }];
    expect(run(sel).target.selector).toEqual(sel);
    expect(run([{ type: 'PointSelector', x: 'NaN', y: 3 }]).target.selector).toHaveLength(1);
  });

  it('prefers an existing SvgSelector in an array (no-op)', () => {
    const sel = [
      { type: 'PointSelector', x: 10, y: 100 },
      { type: 'SvgSelector', value: STYLED },
    ];
    const a = run(sel);
    expect(a.target.selector).toEqual(sel);
    expect(item(a).svgSelector.value).toBe(STYLED);
  });

  it('does not circle a tiny xywh when an SvgSelector is present', () => {
    const sel = [
      { type: 'SvgSelector', value: STYLED },
      { type: 'FragmentSelector', value: 'xywh=1,1,2,2' },
    ];
    expect(run(sel).target.selector).toEqual(sel);
  });

  it('rebuilds a polygon as a path from numbers only', () => {
    const a = run([
      {
        type: 'SvgSelector',
        value:
          '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><polygon points="-10.5,20 30,40 50,-60" onclick="x()"/></svg>',
      },
      { type: 'FragmentSelector', value: 'xywh=0,0,60,100' },
    ]);
    const svg = item(a).svgSelector.value as string;
    expect(svg).toContain('<path d="M -10.5 20 L 30 40 L 50 -60 Z"');
    expect(svg).not.toMatch(/onload|onclick|polygon|alert/);
    expect(item(a).fragmentSelector).toEqual([0, 0, 60, 100]);
  });

  it('keeps a polyline open and unfilled', () => {
    const svg = item(run({ type: 'SvgSelector', value: '<svg><polyline points="0 0 10 10 20 0"/></svg>' })).svgSelector
      .value as string;
    expect(svg).toContain('d="M 0 0 L 10 10 L 20 0"');
    expect(svg).toContain('fill="none"');
  });

  it('drops a malformed polygon SVG and keeps the fragment bbox', () => {
    for (const points of ['1,2 3', 'a,b c,d e,f', '1,2 3,4', '']) {
      const a = run([
        { type: 'SvgSelector', value: `<svg><polygon points="${points}"/></svg>` },
        { type: 'FragmentSelector', value: 'xywh=1,2,30,40' },
      ]);
      expect(a.target.selector).toEqual([{ type: 'FragmentSelector', value: 'xywh=1,2,30,40' }]);
      expect(item(a).svgSelector).toBeUndefined();
    }
  });

  it('removes the selector when a lone SVG polygon is malformed', () => {
    const a = run({ type: 'SvgSelector', value: '<svg><polygon points="x"/></svg>' });
    expect(a.target.selector).toBeUndefined();
    expect(item(a).selector).toEqual([]);
  });

  it('canonicalises pixel: so Mirador can read it, and leaves percent: alone', () => {
    const a = run({ type: 'FragmentSelector', value: 'xywh=pixel:10,20,300,400' });
    expect(a.target.selector.value).toBe('xywh=10,20,300,400');
    expect(item(a).fragmentSelector).toEqual([10, 20, 300, 400]);

    const pct = run({ type: 'FragmentSelector', value: 'xywh=percent:10,20,30,40' });
    expect(pct.target.selector.value).toBe('xywh=percent:10,20,30,40');
  });

  it('keeps a t= part and handles decimals', () => {
    expect(run({ type: 'FragmentSelector', value: 'xywh=pixel:1,2,30,40&t=5,9' }).target.selector.value).toBe(
      'xywh=1,2,30,40&t=5,9'
    );
    const a = run({ type: 'FragmentSelector', value: 'xywh=10.5,20.5,0.5,0.5' });
    expect(a.target.selector.type).toBe('SvgSelector');
    expect(item(a).svgSelector.value).toContain('M 10.75 8.75');
    expect(run({ type: 'FragmentSelector', value: 't=5,9' }).target.selector.value).toBe('t=5,9');
  });

  it('is idempotent', () => {
    for (const sel of [
      { type: 'FragmentSelector', value: 'xywh=100,200,1,1' },
      { type: 'PointSelector', x: 10, y: 100 },
      [{ type: 'SvgSelector', value: '<svg><polygon points="0,0 10,0 10,10"/></svg>' }],
      { type: 'FragmentSelector', value: 'xywh=pixel:1,2,3,4' },
    ]) {
      const once = run(sel);
      const twice = JSON.parse(JSON.stringify(once));
      normalizeTargetSelector(twice);
      expect(twice).toEqual(once);
    }
  });

  it('does not throw on malformed input and does not mutate the original target', () => {
    for (const t of [undefined, null, 'str', 5, [], { selector: null }, { selector: [null, 3, 'x', {}] }]) {
      expect(() => normalizeTargetSelector({ target: t })).not.toThrow();
    }
    const target = { source: SRC, selector: { type: 'PointSelector', x: 1, y: 2 } };
    normalizeTargetSelector({ target });
    expect(target.selector).toEqual({ type: 'PointSelector', x: 1, y: 2 });
  });

  it('keeps the real v3 page (point + circle array) stable, styling its circles once', () => {
    const page = JSON.parse(JSON.stringify(v3Annotations));
    const before = JSON.parse(JSON.stringify(page.items));
    transformPointAnnotations(page);
    const once = JSON.parse(JSON.stringify(page.items));
    transformPointAnnotations(page);
    expect(page.items).toEqual(once);
    const pointed = page.items.filter((i: { target: { selector?: unknown } }) => Array.isArray(i.target.selector));
    expect(pointed.length).toBeGreaterThan(0);
    for (const p of pointed) {
      const original = before.find((b: { id: string }) => b.id === p.id);
      expect(p.target.selector[0]).toEqual(original.target.selector[0]);
      // Same circle as the producer's, now with the plugin's point style.
      expect(p.target.selector[1].value).toContain('stroke="#00BFFF"');
      expect(pointOf(p.target.selector)).toEqual(pointOf(original.target.selector));
    }
  });
});

describe('embedded pages (panel path)', () => {
  it('applies the selector pass to annotations read from the store', () => {
    const state = {
      'https://iiif.example.org/page/1': {
        json: {
          type: 'AnnotationPage',
          items: [ann({ type: 'PointSelector', x: 5, y: 50 })],
        },
      },
    };
    const res = normalizeAnnotationResources(state);
    const target = res['a'].target as unknown as { selector: { type: string }[] };
    expect(target.selector.map((s) => s.type)).toEqual(['PointSelector', 'SvgSelector']);
    // The store's own JSON is untouched.
    expect(state['https://iiif.example.org/page/1'].json.items[0].target.selector).toEqual({
      type: 'PointSelector',
      x: 5,
      y: 50,
    });
  });
});

describe('normalizeTargetSelector hardening', () => {
  const svg = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

  it('leaves an SVG untouched when a polygon sits beside other shapes', () => {
    const value = svg('<g><polygon points="0,0 10,0 10,10"/><circle cx="100" cy="100" r="5"/><path d="M 200 200 L 300 300"/></g>');
    expect(run({ type: 'SvgSelector', value }).target.selector.value).toBe(value);
  });

  it('keeps a producer fill="none" and stroke when rebuilding', () => {
    const value = svg('<polygon points="0,0 10,0 10,10" fill="none" stroke="#ff0000" stroke-width="4"/>');
    const out = run({ type: 'SvgSelector', value }).target.selector.value;
    expect(out).toContain('fill="none"');
    expect(out).toContain('stroke="#ff0000"');
    expect(out).toContain('stroke-width="4"');
  });

  it.each([
    '<!-- <polygon points="1"/> --><polygon points="0,0 1,0 1,1"/>',
    '<!<!-- -->-- <polygon points="0,0 9,0 9,9"/> --><polygon points="0,0 1,0 1,1"/>',
    '<![CDATA[ <polygon points="0,0 9,0 9,9"/> ]]><polygon points="0,0 1,0 1,1"/>',
  ])('leaves SVGs with comments or CDATA untouched: %s', (inner) => {
    const value = svg(inner);
    expect(run({ type: 'SvgSelector', value }).target.selector.value).toBe(value);
  });

  it('keeps a t= part next to a tiny xywh by appending the circle', () => {
    const a = run({ type: 'FragmentSelector', value: 'xywh=1,2,1,1&t=5,9' });
    expect(a.target.selector.map((s: { type: string }) => s.type)).toEqual(['FragmentSelector', 'SvgSelector']);
    expect(a.target.selector[0].value).toBe('xywh=1,2,1,1&t=5,9');
  });

  it('stays linear on hostile SVG input', () => {
    const t = Date.now();
    run({ type: 'SvgSelector', value: '<polygon '.repeat(40000) });
    run({ type: 'SvgSelector', value: `<svg><polygon points="${'1'.repeat(300000)}"/></svg>` });
    expect(Date.now() - t).toBeLessThan(1000);
  });
});

describe('pointOf', () => {
  const svg = (inner: string) => ({ type: 'SvgSelector', value: `<svg xmlns="http://www.w3.org/2000/svg">${inner}</svg>` });

  it('reads a PointSelector (numbers or numeric strings)', () => {
    expect(pointOf({ type: 'PointSelector', x: 10, y: 20 })).toEqual({ x: 10, y: 20, r: 12 });
    expect(pointOf([{ type: 'PointSelector', x: '10', y: '20' }])).toEqual({ x: 10, y: 20, r: 12 });
    expect(pointOf({ type: 'PointSelector', t: 3 })).toBeNull();
  });

  it('reads a tiny xywh but not a real region', () => {
    expect(pointOf({ type: 'FragmentSelector', value: 'xywh=10,20,4,2' })).toEqual({ x: 12, y: 21, r: 12 });
    expect(pointOf({ type: 'FragmentSelector', value: 'xywh=10,20,6,2' })).toBeNull();
  });

  it('reads the plugin marker path with its radius, styled or not', () => {
    expect(pointOf(createCircleSvgSelector(10, 100, 20))).toEqual({ x: 10, y: 100, r: 20 });
    expect(pointOf({ type: 'SvgSelector', value: CIRCLE })).toEqual({ x: 10, y: 100, r: 12 });
  });

  it('does not read a lone M as a point, nor rewrite it', () => {
    expect(pointOf(svg('<path d="M 100 188"/>'))).toBeNull();
    expect(markerBounds('M 100 188')).toBeNull();
    const lone = '<svg><path d="M 100 188"/></svg>';
    expect(run({ type: 'SvgSelector', value: lone }).target.selector.value).toBe(lone);
  });

  it('treats a circle bigger than a marker as an area, left untouched', () => {
    expect(pointOf(svg('<circle cx="500" cy="500" r="600"/>'))).toBeNull();
    expect(pointOf(svg('<circle cx="5" cy="6" r="12"/>'))).toEqual({ x: 5, y: 6, r: 12 });
    expect(pointOf(svg('<circle cx="5" cy="6" r="13"/>'))).toBeNull();
    const big = '<svg><circle cx="500" cy="500" r="600"/></svg>';
    expect(run({ type: 'SvgSelector', value: big }).target.selector.value).toBe(big);
  });

  it('rejects a long hostile colour quickly', () => {
    const hostile = `rgb(${' '.repeat(60)}`;
    const long = `rgb(${' '.repeat(50_000)}!`;
    const t = performance.now();
    expect(isCssColour(hostile)).toBe(false);
    expect(isCssColour(long)).toBe(false);
    expect(performance.now() - t).toBeLessThan(100);
    expect(isCssColour('rgb( 1, 2, 3 )')).toBe(true);
  });

  it('reads an unstyled single circle but not a styled one or a lone shape among others', () => {
    expect(pointOf(svg('<circle cx="5" cy="6" r="7"/>'))).toEqual({ x: 5, y: 6, r: 7 });
    expect(pointOf(svg('<circle cx="5" cy="6" r="7" fill="red"/>'))).toBeNull();
    expect(pointOf(svg('<circle cx="5" cy="6" r="7" style="stroke:red"/>'))).toBeNull();
    expect(pointOf(svg('<circle cx="5" cy="6" r="7"/><circle cx="1" cy="1" r="1"/>'))).toBeNull();
    expect(pointOf(svg('<circle cx="5" cy="6" r="0"/>'))).toBeNull();
  });

  it('lets an SvgSelector decide: a polygon beside a PointSelector is an area', () => {
    expect(pointOf([{ type: 'PointSelector', x: 1, y: 1 }, svg('<polygon points="0,0 10,0 10,10"/>')])).toBeNull();
    expect(pointOf(svg('<path d="M 0 0 L 10 10 L 0 10 Z"/>'))).toBeNull();
  });

  it('returns null for nothing usable', () => {
    for (const v of [undefined, null, 'x', 5, [], [null, 3]]) expect(pointOf(v)).toBeNull();
  });
});

describe('point restyle (fallback without the marker plugin)', () => {
  it('gives an unstyled circle the plugin point style, as a marker path', () => {
    const a = run({ type: 'SvgSelector', value: '<svg><circle cx="5" cy="6" r="7"/></svg>' });
    const value = a.target.selector.value as string;
    expect(value).toContain('stroke="#00BFFF"');
    expect(value).toContain('stroke-width="1.5"');
    expect(value).toContain('fill="#00BFFF"');
    expect(value).toContain('fill-opacity="0.18"');
    expect(pointOf(a.target.selector)).toEqual({ x: 5, y: 6, r: 7 });
  });

  it('restyles an unstyled marker path and keeps a styled circle as the producer wrote it', () => {
    expect(run({ type: 'SvgSelector', value: CIRCLE }).target.selector.value).toBe(STYLED);
    const styled = '<svg><circle cx="5" cy="6" r="7" stroke="red"/></svg>';
    expect(run({ type: 'SvgSelector', value: styled }).target.selector.value).toBe(styled);
  });
});

describe('area style', () => {
  const poly = '<svg><polygon points="0,0 10,0 10,10"/></svg>';

  it('draws a closed polygon stroke-only by default', () => {
    const out = run({ type: 'SvgSelector', value: poly }).target.selector.value;
    expect(out).toContain('fill="none"');
    expect(out).toContain('stroke="#1a73e8"');
    expect(out).toContain('stroke-width="2"');
  });

  it('honours producer colours and the host area style', () => {
    const a = ann({ type: 'SvgSelector', value: '<svg><polygon points="0,0 10,0 10,10" fill="#00ff00"/></svg>' });
    normalizeTargetSelector(a, { areaStyle: { stroke: 'red', strokeWidth: 3, fill: 'rgba(0,0,0,0.1)' } });
    expect((a.target.selector as { value: string }).value).toContain('fill="#00ff00"');
    expect((a.target.selector as { value: string }).value).toContain('stroke="red"');
    expect((a.target.selector as { value: string }).value).toContain('stroke-width="3"');
    const b = ann({ type: 'SvgSelector', value: poly });
    normalizeTargetSelector(b, { areaStyle: { fill: 'rgba(0,0,0,0.1)' } });
    expect((b.target.selector as { value: string }).value).toContain('fill="rgba(0,0,0,0.1)"');
  });

  it('keeps the numeric radius argument working', () => {
    const a = ann({ type: 'PointSelector', x: 1, y: 2 });
    normalizeTargetSelector(a, 20);
    expect(pointOf(a.target.selector)).toEqual({ x: 1, y: 2, r: 20 });
  });
});

describe('colour validation', () => {
  it('accepts plain CSS colours only', () => {
    for (const c of ['#fff', '#1a73e8', 'rgb(1, 2, 3)', 'rgba(1,2,3,.5)', 'hsl(120 50% 50%)', 'hsla(120, 50%, 50%, 0.3)', 'red']) {
      expect(isCssColour(c)).toBe(true);
    }
    for (const c of ['url(x)', 'red;x', 'red}', '{a', 'var(--x)', 'expression(1)', 'a b', '', 5, undefined, 'rgb(1,2,3);color:red']) {
      expect(isCssColour(c)).toBe(false);
    }
  });

  it('drops invalid parts of an area style', () => {
    expect(sanitizeAreaStyle({ stroke: 'url(x)', fill: 'blue', strokeWidth: 500 })).toEqual({ fill: 'blue' });
    expect(sanitizeAreaStyle({ strokeWidth: 3 })).toEqual({ strokeWidth: 3 });
    expect(sanitizeAreaStyle('x')).toEqual({});
  });
});

describe('svgBounds', () => {
  it('reads a path with one huge command without overflowing the stack', () => {
    const d = `M0 0H${'1 '.repeat(127_000)}`;
    expect(d.length).toBeLessThan(256_000);
    expect(svgBounds(`<svg><path d="${d}"/></svg>`)).toEqual([0, 0, 1, 0]);
  });

  it('reads a polygon path with negative and decimal coordinates', () => {
    expect(svgBounds('<svg><path d="M -10.5 20 L 30 40.25 L 50 -60 Z"/></svg>')).toEqual([-10.5, -60, 60.5, 100.25]);
  });

  it('reads polygon, rect, circle and ellipse SVG shapes', () => {
    expect(svgBounds('<svg><polygon points="0,0 10,5 4,-8"/></svg>')).toEqual([0, -8, 10, 13]);
    expect(svgBounds('<svg><rect x="5" y="6" width="10" height="20"/></svg>')).toEqual([5, 6, 10, 20]);
    expect(svgBounds('<svg><circle cx="50" cy="50" r="10"/></svg>')).toEqual([40, 40, 20, 20]);
    expect(svgBounds('<svg><ellipse cx="50" cy="50" rx="10" ry="5"/></svg>')).toEqual([40, 45, 20, 10]);
  });

  it('handles relative path commands', () => {
    expect(svgBounds('<svg><path d="m 10 10 l 20 0 v 15 h -20 z"/></svg>')).toEqual([10, 10, 20, 15]);
  });

  it('reads width, not stroke-width', () => {
    expect(svgBounds('<svg><rect stroke-width="2" x="5" y="6" width="100" height="20"/></svg>')).toEqual([5, 6, 100, 20]);
  });

  it('does not take a producer semicircle for the marker', () => {
    expect(svgBounds('<svg><path d="M 0 0 A 50 50 0 0 1 100 0"/></svg>')![2]).toBeGreaterThan(100);
  });

  it('survives 200k coordinates and hostile tag runs quickly', () => {
    const t = Date.now();
    const pts = Array.from({ length: 200000 }, (_, i) => `${i},${i}`).join(' ');
    expect(svgBounds(`<svg><polygon points="${pts}"/></svg>`)).toBeNull();
    expect(svgBounds('<path '.repeat(40000))).toBeNull();
    expect(svgBounds(`<svg><path d="M 1 ${'1'.repeat(40000)}x"/></svg>`)).not.toBeUndefined();
    expect(Date.now() - t).toBeLessThan(1500);
  });

  it('still reads a large-but-allowed polygon', () => {
    const pts = Array.from({ length: 5000 }, (_, i) => `${i},${i}`).join(' ');
    expect(svgBounds(`<svg><polygon points="${pts}"/></svg>`)).toEqual([0, 0, 4999, 4999]);
  });

  it('gives a lone move a point-sized box', () => {
    expect(svgBounds('<svg><path d="M 100 188"/></svg>')).toEqual([88, 176, 24, 24]);
  });
});

describe('isCssColour keywords', () => {
  it('accepts keywords that contain "url" or "var" and rejects function and injection forms', () => {
    for (const ok of ['burlywood', 'saddlebrown', 'darkslategray', 'lavender']) expect(isCssColour(ok)).toBe(true);
    for (const bad of ['url(x)', 'url(javascript:1)', 'var(--x)', 'expression(1)', 'red;x', 'red{', 'rgb(var(--x))'])
      expect(isCssColour(bad)).toBe(false);
  });
});
