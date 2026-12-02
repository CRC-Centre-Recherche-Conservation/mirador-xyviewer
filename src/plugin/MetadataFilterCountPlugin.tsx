/**
 * MetadataFilterCountPlugin
 *
 * Mirador's annotations panel announces "Showing N annotations" from its own state, which
 * knows nothing of the metadata filter. This wrap of WindowSideBarAnnotationsPanel passes it
 * the number of annotations the panels really list while a filter hides some.
 */

import React, { useContext, useMemo } from 'react';
import { ReactReduxContext } from 'react-redux';
import { getAnnotationResourcesByMotivationForCanvas } from 'mirador';
import type { MiradorPlugin, MiradorState } from '../types/mirador';
import { containPlugin } from './containPlugin';
import { forgetClosedWindows, storeLookup, useFilterRevision, withChainProps } from './overlayChain';

/**
 * Annotations a panel lists: those the filter does not hide, plus the selected one.
 * @internal Exposed for tests; not part of the public API.
 */
export function listedAnnotationCount(
  ids: readonly string[],
  hidden: ReadonlySet<string> | undefined,
  selectedAnnotationId?: string | null,
): number {
  if (!hidden?.size) return ids.length;
  return ids.filter((id) => id === selectedAnnotationId || !hidden.has(id)).length;
}

/** Ids Mirador lists for one canvas (its displayed motivations), undefined when they cannot be read. */
function listedIds(state: unknown, windowId: string, canvasId: string): string[] | undefined {
  try {
    const resources = getAnnotationResourcesByMotivationForCanvas?.(state, { canvasId, windowId });
    if (!Array.isArray(resources)) return undefined;
    return resources.map((res) => res?.id).filter((id): id is string => typeof id === 'string');
  } catch {
    return undefined;
  }
}

interface TargetProps {
  windowId: string;
  annotationCount?: number;
  /** Canvases the panel shows, one list each. */
  canvasIds?: string[];
  [key: string]: unknown;
}

interface PluginWrapperProps {
  targetProps: TargetProps;
  TargetComponent: React.ComponentType<TargetProps>;
  /** Rest of Mirador's wrap chain, when other plugins wrap the same target. */
  children?: React.ReactNode;
  /** Annotation state of each visible canvas: changes when the lists may have. */
  annotationSources?: readonly unknown[];
  selectedAnnotationId?: string | null;
}

const NO_CANVASES: string[] = [];

export const MetadataFilterCountPluginComponent: React.FC<PluginWrapperProps> = ({
  targetProps,
  TargetComponent,
  children,
  annotationSources,
  selectedAnnotationId,
}) => {
  const { windowId } = targetProps;
  const canvasIds = Array.isArray(targetProps.canvasIds) ? targetProps.canvasIds : NO_CANVASES;
  const store = useContext(ReactReduxContext)?.store;
  // Re-read the filters whenever what they hide may have changed.
  useFilterRevision(windowId);
  const hiddenFor = storeLookup(windowId);
  const filtering = canvasIds.some((canvasId) => !!hiddenFor(canvasId)?.size);

  // The lists are read only while a filter hides something, and again when the annotations change
  // (`canvasKey` stands for `canvasIds` in the dependencies).
  const canvasKey = canvasIds.join('\n');
  const lists = useMemo(
    () => (filtering && store ? canvasIds.map((canvasId) => listedIds(store.getState(), windowId, canvasId)) : undefined),
    [filtering, store, windowId, canvasKey, annotationSources],
  );

  let annotationCount = targetProps.annotationCount;
  if (lists && lists.every((ids): ids is string[] => !!ids)) {
    // Hidden ids are those of the canvas whose page lists the annotation, as in the panels.
    annotationCount = lists.reduce((n, ids, i) => n + listedAnnotationCount(ids, hiddenFor(canvasIds[i]), selectedAnnotationId), 0);
  }

  if (children) return <>{withChainProps(children, { annotationCount })}</>;
  return <TargetComponent {...targetProps} annotationCount={annotationCount} />;
};

const sourcesMemo = new Map<string, unknown[]>();

/** @internal Exposed for tests; not part of the public API. */
export function mapStateToProps(
  state: MiradorState,
  { targetProps }: { targetProps: { windowId: string; canvasIds?: unknown } },
) {
  const { windowId } = targetProps;
  const canvasIds = Array.isArray(targetProps.canvasIds) ? (targetProps.canvasIds as unknown[]) : [];
  const sources = canvasIds.map((id) => (typeof id === 'string' ? state.annotations?.[id] : undefined));
  // Same array while the annotation state of each canvas is: unrelated store changes re-render nothing.
  forgetClosedWindows(sourcesMemo, state);
  const prev = sourcesMemo.get(windowId);
  const same = !!prev && prev.length === sources.length && prev.every((s, i) => s === sources[i]);
  if (!same) sourcesMemo.set(windowId, sources);
  return {
    annotationSources: same ? prev : sources,
    selectedAnnotationId: state.windows?.[windowId]?.selectedAnnotationId as string | undefined,
  };
}

/**
 * Plugin definition for Mirador. Internal: shipped as part of `metadataFiltersPlugin`.
 */
export const metadataFilterCountPlugin: MiradorPlugin = containPlugin({
  target: 'WindowSideBarAnnotationsPanel',
  mode: 'wrap',
  name: 'MetadataFilterCountPlugin',
  component: MetadataFilterCountPluginComponent as unknown as MiradorPlugin['component'],
  mapStateToProps: mapStateToProps as unknown as MiradorPlugin['mapStateToProps'],
});

export default metadataFilterCountPlugin;
