/**
 * Canvas-space geometry for linked annotations: zone bounds, union framing and the
 * "is it in view" test. Viewport units follow Mirador: the world is in canvas pixels and
 * zoom is 1 / visible world width (about 0.0005 for a 2000 px wide view).
 */

import type { IIIFAnnotation } from '../types/iiif';
import { parsePoint, parseXYWH, svgBounds, DEFAULT_POINT_RADIUS } from '../utils/annotationSelectors';

export type Box = [number, number, number, number];

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Canvas bounds [x, y, w, h] of a normalized annotation's target, null when it has no region. */
export function annotationBounds(resource: IIIFAnnotation | undefined): Box | null {
  const target = resource?.target;
  if (!target) return null;
  if (typeof target === 'string') {
    const c = parseXYWH(target.split('#')[1] ?? '');
    return c ? [c.x, c.y, c.w, c.h] : null;
  }
  const raw = (target as { selector?: unknown }).selector;
  const selectors = ([raw ?? []].flat() as unknown[]).filter(isObject);
  for (const s of selectors) {
    if (s.type === 'SvgSelector' && typeof s.value === 'string') {
      const b = svgBounds(s.value);
      if (b) return b;
    }
  }
  for (const s of selectors) {
    if (s.type === 'FragmentSelector' && typeof s.value === 'string') {
      const c = parseXYWH(s.value);
      if (c) return [c.x, c.y, c.w, c.h];
    }
  }
  for (const s of selectors) {
    const p = parsePoint(s);
    if (p) return [p.x - DEFAULT_POINT_RADIUS, p.y - DEFAULT_POINT_RADIUS, DEFAULT_POINT_RADIUS * 2, DEFAULT_POINT_RADIUS * 2];
  }
  return null;
}

export function unionBox(boxes: Box[]): Box | null {
  if (boxes.length === 0) return null;
  const x1 = Math.min(...boxes.map((b) => b[0]));
  const y1 = Math.min(...boxes.map((b) => b[1]));
  const x2 = Math.max(...boxes.map((b) => b[0] + b[2]));
  const y2 = Math.max(...boxes.map((b) => b[1] + b[3]));
  return [x1, y1, x2 - x1, y2 - y1];
}

/** Where the canvas sits in Mirador's world (non-zero origin in book view). */
export interface WorldOffset {
  x: number;
  y: number;
  /** Factor Mirador applies to the canvas pixels in the world (book view of unequal canvases); 1 when absent. */
  scale?: number;
}

/** Mirador viewport: `x`/`y` is the view centre in world pixels, `zoom` is 1 / visible world width. */
export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

/** `box` in world pixels, widened by `margin` (fraction of its size) on each side. */
export function worldBox(box: Box, offset: WorldOffset, margin = 0.1): Box {
  const k = offset.scale ?? 1;
  return [
    offset.x + (box[0] - box[2] * margin) * k,
    offset.y + (box[1] - box[3] * margin) * k,
    box[2] * k * (1 + 2 * margin),
    box[3] * k * (1 + 2 * margin),
  ];
}

/**
 * Viewport that shows `box` with `margin` (fraction of its size) on each side. The zoom is
 * capped at `maxZoom` so the viewer does not re-clamp it and shift the centre.
 */
export function frameBox(box: Box, offset: WorldOffset, aspect: number, margin = 0.1, maxZoom?: number): ViewportState {
  const k = offset.scale ?? 1;
  const w = box[2] * k * (1 + 2 * margin);
  const h = box[3] * k * (1 + 2 * margin);
  const visibleWidth = Math.max(w, h * aspect);
  const zoom = visibleWidth > 0 ? 1 / visibleWidth : 1;
  return {
    x: offset.x + (box[0] + box[2] / 2) * k,
    y: offset.y + (box[1] + box[3] / 2) * k,
    zoom: maxZoom !== undefined && maxZoom > 0 ? Math.min(zoom, maxZoom) : zoom,
  };
}

/** The viewport moved (zoom kept) to centre `box`, or null when `box` is already fully in view. */
export function panIfOutOfView(box: Box, offset: WorldOffset, view: ViewportState, aspect: number): ViewportState | null {
  if (!(view.zoom > 0) || !(aspect > 0)) return null;
  const halfW = 1 / view.zoom / 2;
  const halfH = halfW / aspect;
  const k = offset.scale ?? 1;
  const x1 = offset.x + box[0] * k;
  const y1 = offset.y + box[1] * k;
  const w = box[2] * k;
  const h = box[3] * k;
  const inside = x1 >= view.x - halfW && x1 + w <= view.x + halfW && y1 >= view.y - halfH && y1 + h <= view.y + halfH;
  if (inside) return null;
  return { x: x1 + w / 2, y: y1 + h / 2, zoom: view.zoom };
}
