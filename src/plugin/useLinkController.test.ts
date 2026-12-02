import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('mirador', () => ({
  OSDReferences: { get: () => undefined },
  getCurrentCanvasWorld: () => undefined,
  setCanvas: (windowId: string, canvasId: string) => ({ type: 'SET_CANVAS', windowId, canvasId }),
  updateViewport: (windowId: string, payload: unknown) => ({ type: 'UPDATE_VIEWPORT', windowId, payload }),
}));

import { useLinkController, type LinkControllerParams } from './useLinkController';
import type { LinkIndex } from '../utils/linkIndex';
import type { IIIFAnnotation } from '../types/iiif';

const A = 'https://example.org/canvas/a';
const B = 'https://example.org/canvas/b';
const zone = (canvas: string) =>
  ({ id: 'foo', type: 'Annotation', target: `${canvas}#xywh=10,10,50,50` }) as unknown as IIIFAnnotation;

/** A two-target annotation listed on A: one zone on B, one on A (the index keeps one canvas per base id). */
function params(over: Partial<LinkControllerParams> = {}): LinkControllerParams {
  const resources = { 'foo#target-0': zone(B), 'foo#target-1': zone(A) };
  const index: LinkIndex = {
    entries: new Map([['foo', { id: 'foo', ids: Object.keys(resources), canvasId: B, listedOn: A, resource: resources['foo#target-0'], resources }]]),
    forward: new Map(),
    inverse: new Map(),
    canvases: [{ id: A }, { id: B }],
  };
  return {
    windowId: 'w1',
    canvasId: A,
    dispatch: vi.fn(),
    hoveredAnnotationIds: [],
    index,
    canvasAnnotationIds: Object.keys(resources),
    annotationResources: resources,
    hiddenIds: new Set(),
    prefs: ['en'],
    ...over,
  };
}

describe('useLinkController zones of a multi-target annotation', () => {
  it('reads the canvas of each zone from its own target, not from the shared index entry', () => {
    const { result } = renderHook(() => useLinkController(params()));
    const { hasZone } = result.current.context;
    expect(hasZone!('foo#target-1')).toBe(true);
    expect(hasZone!('foo#target-0')).toBe(false);
  });

  it('frames only the zone that is on a shown canvas', () => {
    const p = params();
    const { result } = renderHook(() => useLinkController(p));
    result.current.context.zoomTo!('foo#target-1');
    expect(p.dispatch).toHaveBeenCalledTimes(1);
    result.current.context.zoomTo!('foo#target-0');
    expect(p.dispatch).toHaveBeenCalledTimes(1);
  });

  it('falls back to the panel canvas when the target names no canvas of the manifest', () => {
    const resources = { x: { id: 'x', type: 'Annotation', target: 'urn:elsewhere#xywh=1,1,5,5' } as unknown as IIIFAnnotation };
    const { result } = renderHook(() => useLinkController(params({ annotationResources: resources, canvasAnnotationIds: ['x'] })));
    expect(result.current.context.hasZone!('x')).toBe(true);
  });
});
