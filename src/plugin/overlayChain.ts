/**
 * Helpers shared by the plugins that wrap Mirador's AnnotationsOverlay and swap its
 * `annotations` prop (metadata filter, point markers).
 */

import React, { useSyncExternalStore } from 'react';
import { filtersStore } from '../state/filtersStore';

/** Hidden ids of a canvas, or undefined when no filter is active for it. */
export type HiddenLookup = (canvasId: string) => ReadonlySet<string> | undefined;

/** Resource and list shapes Mirador hands to the overlay (only what the plugins read). */
export interface OverlayResource {
  id?: string;
  targetId?: string;
}

export interface OverlayAnnotationList {
  resources?: OverlayResource[];
}

/**
 * Swaps props through the rest of the wrap chain. Each nested wrap element carries
 * its own copy (props and targetProps), so every level down to the target is updated;
 * this keeps the plugin independent of the order hosts register wrap plugins in.
 * `extra` is merged into the nested `targetProps` only.
 */
export function withChainProps(
  node: React.ReactNode,
  swapped: Record<string, unknown>,
  extra?: Record<string, unknown>,
): React.ReactNode {
  if (!React.isValidElement(node)) return node;
  const props = node.props as { targetProps?: object; children?: React.ReactNode };
  const next: Record<string, unknown> = { ...swapped };
  if (props.targetProps) next.targetProps = { ...props.targetProps, ...extra, ...swapped };
  if (props.children) next.children = withChainProps(props.children, swapped, extra);
  return React.cloneElement(node, next);
}

/** Swaps the `annotations` prop through the rest of the wrap chain. */
export const withAnnotations = (
  node: React.ReactNode,
  annotations: unknown,
  extra?: Record<string, unknown>,
): React.ReactNode => withChainProps(node, { annotations }, extra);

/** Per-canvas lookup into filtersStore; only canvases whose filters are initialized. */
export function storeLookup(windowId: string): HiddenLookup {
  return (canvasId) =>
    filtersStore.hasFiltersInitialized(windowId, canvasId)
      ? filtersStore.getHiddenAnnotationIds(windowId, canvasId)
      : undefined;
}

/**
 * Like {@link storeLookup}, for shapes: they are keyed by the canvas they target, which may not
 * be the one whose pages list them (and whose filter hides them).
 */
export function shapeLookup(windowId: string): HiddenLookup {
  const own = storeLookup(windowId);
  const memo = new Map<string, ReadonlySet<string> | undefined>();
  return (canvasId) => {
    if (!memo.has(canvasId)) {
      const foreign = filtersStore.hiddenForOtherCanvas(windowId, canvasId);
      const ids = own(canvasId);
      memo.set(canvasId, foreign.size ? new Set([...(ids ?? []), ...foreign]) : ids);
    }
    return memo.get(canvasId);
  };
}

/**
 * Copies Mirador's annotation lists keeping the resources `keep` accepts. A changed list is a
 * prototype-linked copy (Mirador's list methods keep working), lists are never mutated, and
 * the input array itself is returned when nothing is dropped. `keep` runs once per resource.
 */
export function filterLists<T extends OverlayAnnotationList>(
  lists: T[],
  keep: (res: OverlayResource) => boolean,
): T[] {
  if (!Array.isArray(lists)) return lists;
  let changed = false;
  const out = lists.map((list) => {
    const resources = list?.resources;
    if (!Array.isArray(resources)) return list;
    const kept = resources.filter(keep);
    if (kept.length === resources.length) return list;
    changed = true;
    return Object.create(list, { resources: { value: kept, enumerable: true } }) as T;
  });
  return changed ? out : lists;
}

// Per-window revision, bumped by one module-level listener so a change between render and
// subscription is still seen (useSyncExternalStore re-checks the snapshot after subscribing).
const revisions = new Map<string, number>();
const revisionListeners = new Set<() => void>();
let attached = false;

function attachFiltersListener(): void {
  if (attached) return;
  attached = true;
  filtersStore.subscribe((event) => {
    // Only events that can change what is hidden; UI-only ones (toggle-group) would churn the overlay.
    if (event.type !== 'update-hidden' && event.type !== 'init' && event.type !== 'clear') return;
    revisions.set(event.windowId, (revisions.get(event.windowId) ?? 0) + 1);
    revisionListeners.forEach((l) => l());
  });
}

const subscribeRevision = (listener: () => void) => {
  revisionListeners.add(listener);
  return () => {
    revisionListeners.delete(listener);
  };
};

/** Changes whenever what the metadata filter hides may have changed for the window. */
export function useFilterRevision(windowId: string): number {
  attachFiltersListener();
  return useSyncExternalStore(subscribeRevision, () => revisions.get(windowId) ?? 0);
}

/** Drops the entries of a per-window memo whose window is gone, so closed windows are not kept alive. */
export function forgetClosedWindows(memo: Map<string, unknown>, state: { windows?: Record<string, unknown> }): void {
  const open = state.windows;
  if (!open || memo.size === 0) return;
  for (const windowId of memo.keys()) if (!open[windowId]) memo.delete(windowId);
}
