/**
 * Placement of DOM overlays on the window's OpenSeadragon canvas: finds the viewer, converts
 * canvas pixels to viewer element pixels and re-places on every viewport change.
 */

import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ReactReduxContext } from 'react-redux';
import { OSDReferences, getCurrentCanvasWorld } from 'mirador';

interface OSDPointLike {
  x: number;
  y: number;
}

interface OSDViewportLike {
  viewportToViewerElementCoordinates: (point: OSDPointLike) => OSDPointLike;
  getCenter?: (current?: boolean) => OSDPointLike;
  getFlip?: () => boolean;
  getContainerSize?: () => OSDPointLike;
  deltaPointsFromPixels?: (delta: OSDPointLike, current?: boolean) => OSDPointLike;
  panBy?: (delta: OSDPointLike, immediately?: boolean) => void;
  applyConstraints?: () => void;
  getMaxZoom?: () => number;
  getBounds?: (current?: boolean) => OSDRectLike;
  fitBoundsWithConstraints?: (rect: OSDRectLike, immediately?: boolean) => void;
}

interface OSDRectLike {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OSDViewerLike {
  viewport?: OSDViewportLike;
  canvas?: HTMLElement;
  addHandler: (event: string, handler: () => void) => void;
  removeHandler: (event: string, handler: () => void) => void;
}

interface WorldLike {
  canvasIds?: string[];
  canvasToWorldCoordinates: (canvasId: string) => number[];
  /** Absent before Mirador 4.3: the scale is then derived from the drawn width. */
  canvasScale?: (canvasId: string) => number;
  canvases?: Array<{ id?: string; getWidth?: () => number } | undefined>;
}

const positive = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

/** Factor the world applies to a canvas's pixels: `canvasScale`, else drawn width / canvas width, else 1. */
function scaleIn(world: WorldLike, canvasId: string, drawnWidth: number): number {
  if (world.canvasScale) {
    const scale = world.canvasScale(canvasId);
    return positive(scale) ? scale : 1;
  }
  const width = world.canvases?.find((c) => c?.id === canvasId)?.getWidth?.();
  return positive(width) && positive(drawnWidth) ? drawnWidth / width : 1;
}

/** Where a canvas sits in the world: origin of its pixel (0, 0) and the factor applied to its pixels. */
interface CanvasPlacement {
  x: number;
  y: number;
  scale: number;
}

/** Placement of `canvasId` in `world`, undefined when it is not shown. */
function placementIn(world: WorldLike | undefined, canvasId: string): CanvasPlacement | undefined {
  try {
    if (!world || (world.canvasIds && !world.canvasIds.includes(canvasId))) return undefined;
    const box = world.canvasToWorldCoordinates(canvasId);
    if (!box || !Number.isFinite(box[0]) || !Number.isFinite(box[1])) return undefined;
    return { x: box[0], y: box[1], scale: scaleIn(world, canvasId, box[2]) };
  } catch {
    return undefined;
  }
}

/** Placement of `canvasId` in the window's current world. */
export function canvasPlacement(state: unknown, windowId: string, canvasId: string): CanvasPlacement | undefined {
  try {
    return placementIn(getCurrentCanvasWorld(state, { windowId }) as WorldLike | undefined, canvasId);
  } catch {
    return undefined;
  }
}

/** The window's OpenSeadragon viewer, when it exists (Mirador keeps it in a ref per window). */
export function viewerOf(windowId: string): OSDViewerLike | undefined {
  try {
    const viewer = (OSDReferences.get(windowId) as { current?: OSDViewerLike } | undefined)?.current;
    return viewer?.canvas && viewer.viewport ? viewer : undefined;
  } catch {
    return undefined;
  }
}

/** Viewer element pixel of a world point; OpenSeadragon needs its own Point class. */
function toPixel(viewport: OSDViewportLike, x: number, y: number): OSDPointLike | undefined {
  try {
    // OpenSeadragon needs its own Point (with rotate): clone the prototype of a real one.
    const center = viewport.getCenter?.(true);
    const point = center ? Object.assign(Object.create(Object.getPrototypeOf(center)), { x, y }) : { x, y };
    const p = viewport.viewportToViewerElementCoordinates(point);
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return undefined;
    // OpenSeadragon rotates but does not mirror this conversion.
    const width = viewport.getFlip?.() ? viewport.getContainerSize?.().x : undefined;
    return width === undefined ? p : { x: width - p.x, y: p.y };
  } catch {
    return undefined;
  }
}

/** Pans the viewport as if the image were dragged by (dx, dy) screen pixels (OpenSeadragon's own drag-to-pan). */
export function panByPixels(viewport: OSDViewportLike, dx: number, dy: number): void {
  try {
    if (!viewport.deltaPointsFromPixels || !viewport.panBy) return;
    const flip = viewport.getFlip?.() ? -1 : 1;
    const center = viewport.getCenter?.(true);
    const delta = { x: -dx * flip, y: -dy };
    const point = center ? Object.assign(Object.create(Object.getPrototypeOf(center)), delta) : delta;
    viewport.panBy(viewport.deltaPointsFromPixels(point), true);
  } catch {
    // A viewer that cannot pan is left alone.
  }
}

/**
 * Frames a world rectangle [x, y, w, h] with the viewer's own fit, which pans and zooms as one
 * move within the zoom limits. False when the viewer cannot do it.
 */
export function fitWorldBox(viewport: OSDViewportLike | undefined, box: readonly number[]): boolean {
  try {
    if (!viewport?.fitBoundsWithConstraints || !viewport.getBounds) return false;
    const [x, y, width, height] = box;
    if (![x, y, width, height].every(Number.isFinite) || !(width > 0) || !(height > 0)) return false;
    // OpenSeadragon needs its own Rect: clone the prototype of a real one.
    const rect = Object.assign(Object.create(Object.getPrototypeOf(viewport.getBounds(true))), { x, y, width, height, degrees: 0 });
    viewport.fitBoundsWithConstraints(rect, false);
    return true;
  } catch {
    return false;
  }
}

/** Conversions handed to a `place` callback. */
interface Placement {
  /** Viewer element pixel of a canvas pixel, undefined when the canvas is not in the world. */
  pixelOf: (canvasId: string, x: number, y: number) => OSDPointLike | undefined;
  /** Screen pixels per canvas pixel (zoom included), undefined when unknown. */
  pxPerCanvasPx: (canvasId: string) => number | undefined;
}

/** Animation frames spent looking for the viewer before falling back to a slower timer. */
const LOOKUP_FRAMES = 30;
const LOOKUP_SLOW_MS = 250;

const usable = (v: OSDViewerLike | null | undefined): v is OSDViewerLike => !!(v?.canvas && v.viewport);

/**
 * The window's viewer and a `place` callback run now, and on update-viewport / flip / rotate,
 * while `wanted`. `place` is re-run when `deps` change. Mirador's `viewer` prop is preferred;
 * without it the viewer ref is polled until Mirador fills it.
 */
export function useViewerPlacement(
  windowId: string | undefined,
  wanted: boolean,
  place: (placement: Placement) => void,
  deps: readonly unknown[],
  viewerProp?: OSDViewerLike | null,
): OSDViewerLike | undefined {
  const store = useContext(ReactReduxContext)?.store;
  // The polled viewer, with the window it belongs to: another window's is never used.
  const [found, setFound] = useState(() => ({ windowId, viewer: windowId ? viewerOf(windowId) : undefined }));
  const placeRef = useRef(place);
  placeRef.current = place;
  const active = wanted && !!windowId;
  const fromProp = usable(viewerProp) ? viewerProp : undefined;

  useEffect(() => {
    if (!active || !windowId || fromProp) return undefined;
    let frame = 0;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const look = () => {
      if (stopped) return;
      const current = viewerOf(windowId);
      if (current) {
        setFound((prev) => (prev.windowId === windowId && prev.viewer === current ? prev : { windowId, viewer: current }));
        return;
      }
      if (frame++ < LOOKUP_FRAMES) raf = requestAnimationFrame(look);
      else timer = setTimeout(look, LOOKUP_SLOW_MS);
    };
    look();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [active, windowId, fromProp]);

  const viewer = fromProp ?? (found.windowId === windowId ? found.viewer : undefined);

  // Layout effect: the first placement lands before paint (no flash at the origin).
  useLayoutEffect(() => {
    if (!active || !viewer?.viewport || !windowId) return undefined;
    const viewport = viewer.viewport;
    const run = () => {
      let world: WorldLike | undefined;
      try {
        world = getCurrentCanvasWorld(store?.getState(), { windowId }) as WorldLike | undefined;
      } catch {
        world = undefined;
      }
      const pixelOf: Placement['pixelOf'] = (canvasId, x, y) => {
        const at = placementIn(world, canvasId);
        return at && toPixel(viewport, at.x + x * at.scale, at.y + y * at.scale);
      };
      const pxPerCanvasPx: Placement['pxPerCanvasPx'] = (canvasId) => {
        const a = pixelOf(canvasId, 0, 0);
        const b = pixelOf(canvasId, 1, 0);
        const d = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : NaN;
        return Number.isFinite(d) && d > 0 ? d : undefined;
      };
      placeRef.current({ pixelOf, pxPerCanvasPx });
    };
    run();
    viewer.addHandler('update-viewport', run);
    viewer.addHandler('flip', run);
    viewer.addHandler('rotate', run);
    return () => {
      viewer.removeHandler('update-viewport', run);
      viewer.removeHandler('flip', run);
      viewer.removeHandler('rotate', run);
    };
  }, [viewer, store, windowId, active, ...deps]);

  return viewer;
}
