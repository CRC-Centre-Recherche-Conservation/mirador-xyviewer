/**
 * Display normalisation of target selectors (WADM §4.2 arrays, PointSelector,
 * SVG polygons, `pixel:` fragments). Version-blind: it runs on the normalized
 * model, so it knows nothing about v2/v3 wire formats. Shared by the fetch
 * postprocessor and the panel path; idempotent, never throws.
 */

/** Default radius for point markers in pixels */
export const DEFAULT_POINT_RADIUS = 12;

/** Threshold to consider an annotation as a point */
export const POINT_SIZE_THRESHOLD = 5;

/** Default colours of the plugin's shapes (circle markers and rebuilt polygons) */
const DEFAULT_STROKE = '#1a73e8';
const DEFAULT_STROKE_WIDTH = 2;
/** Point circle without the marker plugin: Mirador's default annotation colour, a faint tint and a thin stroke. */
const POINT_COLOUR = '#00BFFF';

/** Display style of closed areas; areas are stroke-only unless the producer styled them. */
export interface AreaStyle {
  stroke?: string;
  strokeWidth?: number;
  fill?: string;
}

type Selector = Record<string, unknown>;

const isObject = (v: unknown): v is Selector => typeof v === 'object' && v !== null && !Array.isArray(v);

const NUMBER = /[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?/g;

/** All numbers in a string, in order. */
export function extractNumbers(s: string): number[] {
  return (s.match(NUMBER) ?? []).map(Number).filter(Number.isFinite);
}

/**
 * Pixel region of a media-fragment value (`xywh=x,y,w,h`, optionally `pixel:`
 * prefixed, optionally combined with other parts such as `&t=`). `percent:`
 * cannot be resolved without the canvas size, so it yields null.
 */
export function parseXYWH(value: string): { x: number; y: number; w: number; h: number } | null {
  if (typeof value !== 'string') return null;
  const part = value.replace(/^#/, '').split('&').find((p) => p.startsWith('xywh='));
  if (!part) return null;
  const nums = part.slice(5).replace(/^pixel:/, '').split(',');
  if (nums.length !== 4 || !nums.every((n) => /^\d+(\.\d+)?$/.test(n))) return null;
  const [x, y, w, h] = nums.map(Number);
  return { x, y, w, h };
}

/** Circle marker as the plugin's own path form (also what bounds parsing expects). */
export function createCircleSvgSelector(x: number, y: number, radius: number = DEFAULT_POINT_RADIUS): Selector {
  return {
    type: 'SvgSelector',
    value: `<svg xmlns="http://www.w3.org/2000/svg"><path d="M ${x} ${y - radius} A ${radius} ${radius} 0 1 1 ${x} ${y + radius} A ${radius} ${radius} 0 1 1 ${x} ${y - radius}" fill="${POINT_COLOUR}" fill-opacity="0.18" stroke="${POINT_COLOUR}" stroke-width="1.5"/></svg>`,
  };
}

/** PointSelector coordinates (numbers or numeric strings), else null. */
export function parsePoint(selector: unknown): { x: number; y: number } | null {
  if (!isObject(selector) || selector.type !== 'PointSelector') return null;
  const x = typeof selector.x === 'string' && selector.x.trim() ? Number(selector.x) : selector.x;
  const y = typeof selector.y === 'string' && selector.y.trim() ? Number(selector.y) : selector.y;
  return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y)
    ? { x, y }
    : null;
}

/** Longest SvgSelector value we parse; larger ones are treated as malformed. */
export const MAX_SVG_LENGTH = 256_000;

/** Value of a quoted attribute in one tag's text (anchored on whitespace, so `width` never hits `stroke-width`). */
export function svgAttr(tag: string, name: string): string | undefined {
  const m = tag.match(new RegExp(String.raw`\s${name}\s*=\s*(?:"([^"]*)"|'([^']*)')`));
  return m ? (m[1] ?? m[2]) : undefined;
}

const POLY_TAG = /<(polygon|polyline)\b[^<>]*>/gi;
const ANY_SHAPE = /<(?:path|circle|ellipse|rect|line|polygon|polyline)\b/gi;
const N = String.raw`([-+]?(?:\d+(?:\.\d*)?|\.\d+))`;
const SEP = String.raw`[\s,]+`;
/** The plugin's own marker: `M x y A r r 0 1 1 x y+2r A r r 0 1 1 x y` (two equal arcs back to the start). */
const MARKER_PATH = new RegExp(
  String.raw`^\s*M\s*${N}${SEP}${N}\s*A\s*${N}${SEP}${N}\s+0\s+1\s+1\s+${N}${SEP}${N}\s*A\s*${N}${SEP}${N}\s+0\s+1\s+1\s+${N}${SEP}${N}\s*$`
);

/** Circle marker [x, y, w, h] when `d` is exactly the plugin's marker path. */
export function markerBounds(d: string): [number, number, number, number] | null {
  const m = d.length < 300 ? d.match(MARKER_PATH) : null;
  if (!m) return null;
  const [x, y, rx, ry, x1, y1, rx2, ry2, x2, y2] = m.slice(1).map(Number);
  const r = rx;
  const same = ry === r && rx2 === r && ry2 === r && x1 === x && x2 === x && y2 === y && y1 === y + 2 * r;
  // The path starts at (x, y - r): add the radius back to get the centre.
  return same && r > 0 ? [x - r, y, r * 2, r * 2] : null;
}

/** A point read from selectors: centre and radius in canvas pixels. */
export interface PointShape {
  x: number;
  y: number;
  r: number;
}

/** Point described by one SVG value: the plugin's marker path, or a single small circle. */
function svgPoint(svg: string): (PointShape & { styled: boolean; circle: boolean }) | null {
  if (svg.length > MAX_SVG_LENGTH || svg.includes('<!') || /transform\s*=/i.test(svg)) return null;
  const shapes = [...svg.matchAll(ANY_SHAPE)];
  if (shapes.length !== 1) return null;
  const tag = svg.slice(shapes[0].index).match(/^<[^<>]*>/)?.[0] ?? '';
  const styled = ['fill', 'stroke', 'style', 'class'].some((a) => svgAttr(tag, a) !== undefined);
  if (shapes[0][0].toLowerCase() === '<path') {
    const box = markerBounds(svgAttr(tag, 'd') ?? '');
    return box ? { x: box[0] + box[2] / 2, y: box[1] + box[3] / 2, r: box[2] / 2, styled, circle: false } : null;
  }
  if (shapes[0][0].toLowerCase() !== '<circle') return null;
  const [x, y, r] = ['cx', 'cy', 'r'].map((n) => Number(svgAttr(tag, n)));
  // Bigger than a marker is a region the producer drew, not a point.
  const ok = [x, y, r].every(Number.isFinite) && svgAttr(tag, 'r')?.trim() !== '' && r > 0 && r <= DEFAULT_POINT_RADIUS;
  return ok ? { x, y, r, styled, circle: true } : null;
}

const asList = (selectors: unknown): Selector[] => ([selectors ?? []].flat() as unknown[]).filter(isObject);

/**
 * Point described by a target's selectors, else null. Decided from the selectors alone: a
 * PointSelector, a tiny `xywh`, the plugin's marker path or an unstyled
 * single circle no bigger than a marker. An SvgSelector decides on its own (a polygon next to a PointSelector is an area).
 */
export function pointOf(selectors: unknown): PointShape | null {
  const list = asList(selectors);
  const svg = list.find((s) => s.type === 'SvgSelector');
  if (svg) {
    const p = typeof svg.value === 'string' ? svgPoint(svg.value) : null;
    // Only a plain circle or the marker path: a styled circle is an area the producer drew.
    return p && !(p.circle && p.styled) ? { x: p.x, y: p.y, r: p.r } : null;
  }
  for (const s of list) {
    const p = parsePoint(s);
    if (p) return { ...p, r: DEFAULT_POINT_RADIUS };
  }
  for (const s of list) {
    if (s.type !== 'FragmentSelector' || typeof s.value !== 'string') continue;
    const c = parseXYWH(s.value);
    if (c && c.w <= POINT_SIZE_THRESHOLD && c.h <= POINT_SIZE_THRESHOLD) {
      return { x: c.x + c.w / 2, y: c.y + c.h / 2, r: DEFAULT_POINT_RADIUS };
    }
  }
  return null;
}

const COLOR = /^(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d.%\s,/a-z-]+\)|[a-z]+)$/i;

/** True for a plain CSS colour token (hex, rgb(a), hsl(a), keyword): nothing that could carry `url(`, `;` or `{`. */
export function isCssColour(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 64 && COLOR.test(value.trim());
}

/** Producer colour when it is a plain colour token, else the plugin default. */
function colour(tag: string, name: string, fallback: string): string {
  const v = svgAttr(tag, name)?.trim();
  return v && isCssColour(v) ? v : fallback;
}

/** Valid parts of a host area style (colour tokens, width in (0, 100]); anything else is dropped. */
export function sanitizeAreaStyle(style: unknown): AreaStyle {
  if (!isObject(style)) return {};
  const out: AreaStyle = {};
  if (isCssColour(style.stroke)) out.stroke = style.stroke.trim();
  if (isCssColour(style.fill)) out.fill = style.fill.trim();
  const w = style.strokeWidth;
  if (typeof w === 'number' && Number.isFinite(w) && w > 0 && w <= 100) out.strokeWidth = w;
  return out;
}

/** Display options of the selector pass. */
export interface SelectorDisplayOptions {
  /** Radius of circles made from points. */
  pointRadius?: number;
  /** Look of closed areas without producer colours. */
  areaStyle?: AreaStyle;
}

/**
 * Rebuild `<polygon>`/`<polyline>` as a single `<path>` from parsed numbers only
 * (producer markup is never passed through). Returns the new value, null when
 * malformed, or undefined when the SVG must stay untouched (no polygon/polyline,
 * or other shapes alongside that a rebuild would lose).
 */
function rebuildPolygons(svg: string, area: AreaStyle = {}): string | null | undefined {
  // Comments, CDATA and declarations (`<!`) can hide or fake shapes: leave such SVGs untouched.
  if (svg.includes('<!')) return undefined;
  const tags = [...svg.matchAll(POLY_TAG)];
  if (tags.length === 0) return undefined;
  if (svg.length > MAX_SVG_LENGTH) return null;
  if ((svg.match(ANY_SHAPE) ?? []).length !== tags.length) return undefined;

  const subpaths: string[] = [];
  let closedOnly = true;
  for (const m of tags) {
    const closed = m[1].toLowerCase() === 'polygon';
    const raw = svgAttr(m[0], 'points');
    if (raw === undefined || !/^[\s,0-9eE+\-.]*$/.test(raw)) return null;
    const nums = extractNumbers(raw);
    if (nums.length % 2 !== 0 || nums.length < (closed ? 6 : 4)) return null;
    let d = `M ${nums[0]} ${nums[1]}`;
    for (let i = 2; i < nums.length; i += 2) d += ` L ${nums[i]} ${nums[i + 1]}`;
    subpaths.push(closed ? `${d} Z` : d);
    closedOnly &&= closed;
  }

  // Look comes from the first shape's plain colour tokens; anything else gets the
  // plugin default (stroke only, so areas never hide the points under them).
  const first = tags[0][0];
  const fill = colour(first, 'fill', closedOnly ? (area.fill ?? 'none') : 'none');
  const stroke = colour(first, 'stroke', area.stroke ?? DEFAULT_STROKE);
  const width = Number(svgAttr(first, 'stroke-width'));
  const strokeWidth = Number.isFinite(width) && width > 0 && width <= 100 ? width : (area.strokeWidth ?? DEFAULT_STROKE_WIDTH);
  return `<svg xmlns="http://www.w3.org/2000/svg"><path d="${subpaths.join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"/></svg>`;
}

/** Selector list → display-ready list (a new array only when something changed). */
function normalizeSelectorList(list: unknown[], radius: number, area?: AreaStyle): { out: unknown[]; changed: boolean } {
  let changed = false;
  const out: unknown[] = [];

  for (const sel of list) {
    if (!isObject(sel)) {
      out.push(sel);
      continue;
    }
    if (sel.type === 'SvgSelector' && typeof sel.value === 'string') {
      const rebuilt = rebuildPolygons(sel.value, area);
      if (rebuilt === undefined) {
        // Unstyled small producer circle / marker path: Mirador would stroke it black at 1 px.
        const p = svgPoint(sel.value);
        if (p && !p.styled) {
          out.push(createCircleSvgSelector(p.x, p.y, p.r));
          changed = true;
        } else out.push(sel);
      } else {
        changed = true;
        if (rebuilt !== null) out.push({ ...sel, value: rebuilt });
      }
      continue;
    }
    if (sel.type === 'FragmentSelector' && typeof sel.value === 'string') {
      const canonical = sel.value.replace(/(^|[#&])xywh=pixel:/, '$1xywh=');
      if (canonical !== sel.value) {
        changed = true;
        out.push({ ...sel, value: canonical });
        continue;
      }
    }
    out.push(sel);
  }

  const hasSvg = out.some((s) => isObject(s) && s.type === 'SvgSelector');
  if (!hasSvg) {
    const point = out.map(parsePoint).find((p) => p !== null);
    if (point) {
      out.push(createCircleSvgSelector(point.x, point.y, radius));
      changed = true;
    } else {
      // A tiny xywh stands for a point: replace it with a circle, or append the circle
      // when the value carries other parts (`&t=`) that must survive.
      for (const [i, s] of out.entries()) {
        if (!isObject(s) || s.type !== 'FragmentSelector' || typeof s.value !== 'string') continue;
        const c = parseXYWH(s.value);
        if (c && c.w <= POINT_SIZE_THRESHOLD && c.h <= POINT_SIZE_THRESHOLD) {
          const circle = createCircleSvgSelector(c.x + c.w / 2, c.y + c.h / 2, radius);
          if (/^#?xywh=[^&]*$/.test(s.value)) out[i] = circle;
          else out.push(circle);
          changed = true;
          break;
        }
      }
    }
  }
  return { out, changed };
}

/**
 * Normalize the target selector(s) of one annotation for display (replaces the
 * annotation's target, only when something changes). A single selector stays an
 * object, several stay an array.
 */
export function normalizeTargetSelector(
  annotation: Record<string, unknown>,
  options: number | SelectorDisplayOptions = DEFAULT_POINT_RADIUS,
): void {
  const opts: SelectorDisplayOptions = typeof options === 'number' ? { pointRadius: options } : options;
  const radius = opts.pointRadius ?? DEFAULT_POINT_RADIUS;
  const target = annotation.target;
  if (!isObject(target) || target.selector === undefined || target.selector === null) return;

  const list = Array.isArray(target.selector) ? target.selector : [target.selector];
  const { out, changed } = normalizeSelectorList(list, radius, opts.areaStyle);
  if (!changed) return;

  // Replace the target (never mutate it): it may still be shared with Mirador's store.
  const { selector: _old, ...rest } = target;
  void _old;
  annotation.target =
    out.length === 0 ? rest : { ...rest, selector: out.length === 1 && !Array.isArray(target.selector) ? out[0] : out };
}

type Point = [number, number];

/** Bounding box [x, y, w, h] of points, or null when there are none (single pass: no spread limit). */
function boxOf(points: Point[]): [number, number, number, number] | null {
  if (!points.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX - minX, maxY - minY];
}

/** Coordinate budget per SVG: beyond it the box is computed from what was read. */
const MAX_POINTS = 50_000;

/** Numbers per segment of each path command (arcs: only the end point is used). */
const PATH_ARITY: Record<string, number> = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7 };

/** Absolute points visited by a path `d` (curve control points included: a cheap superset). */
function pathPoints(d: string): Point[] {
  const points: Point[] = [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  for (const m of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    if (points.length > MAX_POINTS) break;
    const rel = m[1] === m[1].toLowerCase();
    const cmd = m[1].toUpperCase();
    if (cmd === 'Z') {
      cx = sx;
      cy = sy;
      continue;
    }
    const arity = PATH_ARITY[cmd];
    if (!arity) continue;
    const nums = extractNumbers(m[2]);
    for (let i = 0; i + arity <= nums.length; i += arity) {
      if (points.length > MAX_POINTS) break;
      const seg = nums.slice(i, i + arity);
      if (cmd === 'H' || cmd === 'V') {
        if (cmd === 'H') cx = rel ? cx + seg[0] : seg[0];
        else cy = rel ? cy + seg[0] : seg[0];
        points.push([cx, cy]);
      } else {
        const pairs = cmd === 'A' ? seg.slice(5) : seg;
        // Arcs bulge beyond their end points: widen by the radii (cheap superset).
        const [rx, ry] = cmd === 'A' ? [Math.abs(seg[0]), Math.abs(seg[1])] : [0, 0];
        for (let j = 0; j < pairs.length; j += 2) {
          const px = rel ? cx + pairs[j] : pairs[j];
          const py = rel ? cy + pairs[j + 1] : pairs[j + 1];
          if (j + 2 >= pairs.length) {
            cx = px;
            cy = py;
          }
          if (rx || ry) points.push([px - rx, py - ry], [px + rx, py + ry]);
          else points.push([px, py]);
        }
      }
      if (cmd === 'M' && i === 0) {
        sx = cx;
        sy = cy;
      }
    }
  }
  return points;
}

/**
 * Bounds of an SVG selector value. The plugin's circle marker is read as a point;
 * any other path, polygon, polyline, circle, ellipse or rect gets the box of all
 * its (signed, decimal) coordinates.
 */
export function svgBounds(svg: string): [number, number, number, number] | null {
  if (svg.length > MAX_SVG_LENGTH) return null;
  const attr = svgAttr;
  const num = (tag: string, name: string): number => parseFloat(attr(tag, name) ?? '') || 0;

  const shapes = [...svg.matchAll(/<(path|polygon|polyline|circle|ellipse|rect)\b[^<>]*>/gi)];
  if (shapes.length === 1 && shapes[0][1].toLowerCase() === 'path') {
    const marker = markerBounds(attr(shapes[0][0], 'd') ?? '');
    if (marker) return marker;
    // A lone move is not a point annotation, but the pulse still needs somewhere to go.
    const lone = (attr(shapes[0][0], 'd') ?? '').match(/^\s*M\s*([-+]?[\d.]+)[\s,]+([-+]?[\d.]+)\s*$/);
    if (lone && Number.isFinite(Number(lone[1])) && Number.isFinite(Number(lone[2]))) {
      return [Number(lone[1]) - DEFAULT_POINT_RADIUS, Number(lone[2]) - DEFAULT_POINT_RADIUS, DEFAULT_POINT_RADIUS * 2, DEFAULT_POINT_RADIUS * 2];
    }
  }

  const points: Point[] = [];
  for (const m of shapes) {
    if (points.length > MAX_POINTS) break;
    const tag = m[0];
    // Shapes without their size attribute carry no geometry.
    const sizeAttr = { circle: 'r', ellipse: 'rx', rect: 'width' }[m[1].toLowerCase()];
    if (sizeAttr && attr(tag, sizeAttr) === undefined) continue;
    switch (m[1].toLowerCase()) {
      case 'path':
        // No spread: a long path would overflow the argument limit.
        for (const p of pathPoints(attr(tag, 'd') ?? '')) points.push(p);
        break;
      case 'polygon':
      case 'polyline': {
        const n = extractNumbers(attr(tag, 'points') ?? '');
        for (let i = 0; i + 1 < n.length; i += 2) points.push([n[i], n[i + 1]]);
        break;
      }
      case 'circle': {
        const [cx, cy, r] = [num(tag, 'cx'), num(tag, 'cy'), num(tag, 'r')];
        points.push([cx - r, cy - r], [cx + r, cy + r]);
        break;
      }
      case 'ellipse': {
        const [cx, cy, rx, ry] = [num(tag, 'cx'), num(tag, 'cy'), num(tag, 'rx'), num(tag, 'ry')];
        points.push([cx - rx, cy - ry], [cx + rx, cy + ry]);
        break;
      }
      default: {
        const [x, y] = [num(tag, 'x'), num(tag, 'y')];
        points.push([x, y], [x + num(tag, 'width'), y + num(tag, 'height')]);
      }
    }
  }
  return boxOf(points);
}
