/**
 * Tests for MetadataFiltersPlugin (Pattern A + C+).
 *
 * Covers extractAnnotationsWithMetadata and mapStateToProps — the latter walks the
 * same windows->annotations shape and additionally derives canvasId + filtersEnabled.
 */
import { describe, it, expect } from 'vitest';
import {
  extractAnnotationsWithMetadata,
  mapStateToProps,
  metadataFiltersPlugin,
} from './MetadataFiltersPlugin';
import type { MiradorState } from '../types/mirador';
import {
  miradorState,
  datasetAnnotation,
  datasetAnnotationV2,
  textualAnnotation,
  v2List,
  stateForCanvas,
} from '../test/fixtures/miradorState';

describe('extractAnnotationsWithMetadata', () => {
  it('maps resources to {id, metadata, body, target}', () => {
    const result = extractAnnotationsWithMetadata({
      [datasetAnnotation.id]: datasetAnnotation,
      [textualAnnotation.id]: textualAnnotation,
    });
    expect(result).toEqual([
      { id: 'anno-dataset', metadata: datasetAnnotation.metadata, body: datasetAnnotation.body, target: datasetAnnotation.target },
      { id: 'anno-text', metadata: undefined, body: textualAnnotation.body, target: textualAnnotation.target },
    ]);
  });
});

describe('mapStateToProps', () => {
  it('derives canvasId, filtersEnabled and the annotation resources', () => {
    const props = mapStateToProps(miradorState, { windowId: 'window-1' });
    expect(props.canvasId).toBe('canvas-1');
    expect(props.filtersEnabled).toBe(true);
    expect(Object.keys(props.annotationResources!).sort()).toEqual(['anno-dataset', 'anno-text']);
  });

  it('normalizes a v2 sc:AnnotationList and extracts its metadata', () => {
    const state = stateForCanvas(v2List('list-1', datasetAnnotationV2));

    const props = mapStateToProps(state, { windowId: 'window-1' });
    const anno = props.annotationResources!['anno-dataset'];
    expect(anno?.type).toBe('Annotation');
    expect(anno?.body).toEqual(datasetAnnotation.body);

    // v2 metadata is normalized to the v3 LocalizedString-map shape and extracted.
    expect(extractAnnotationsWithMetadata(props.annotationResources!)).toEqual([
      { id: 'anno-dataset', metadata: datasetAnnotation.metadata, body: datasetAnnotation.body, target: anno!.target },
    ]);
  });

  it('respects filtersEnabled:false on the window', () => {
    const props = mapStateToProps(miradorState, { windowId: 'window-disabled' });
    expect(props.filtersEnabled).toBe(false);
  });

  it('returns empty resources and undefined canvasId for an unknown window', () => {
    const props = mapStateToProps(miradorState, { windowId: 'nope' });
    expect(props.canvasId).toBeUndefined();
    expect(props.annotationResources).toEqual({});
    expect(props.filtersEnabled).toBe(true); // undefined !== false
  });
});

describe('mapStateToProps propertyGroupOf', () => {
  it('passes a function through and drops other values', () => {
    const fn = () => 'G';
    const run = (propertyGroupOf: unknown) =>
      mapStateToProps(
        { ...miradorState, config: { ...miradorState.config, scientificAnnotations: { propertyGroupOf } } } as never,
        { windowId: 'window-1' },
      ).propertyGroupOf;
    expect(run(fn)).toBe(fn);
    expect(run('x')).toBeUndefined();
  });
});

describe('mapStateToProps language', () => {
  it('passes Mirador config.language through', () => {
    const state = { ...miradorState, config: { ...miradorState.config, language: 'fr' } };
    expect(mapStateToProps(state, { windowId: 'window-1' }).language).toBe('fr');
  });
});

describe('plugin export', () => {
  it('is the panel plugin, the canvas overlay plugin and the panel count plugin', () => {
    expect(Array.isArray(metadataFiltersPlugin)).toBe(true);
    const [panel, overlay, count] = metadataFiltersPlugin;
    expect(count.target).toBe('WindowSideBarAnnotationsPanel');
    expect(count.mode).toBe('wrap');
    expect(panel.target).toBe('OpenSeadragonViewer');
    expect(panel.mode).toBe('add');
    expect(typeof panel.mapStateToProps).toBe('function');
    expect(overlay.target).toBe('AnnotationsOverlay');
    expect(overlay.mode).toBe('wrap');
  });

  it('yields every target once flattened like Mirador does, nested or spread', () => {
    // Mirador's filterValidPlugins spreads array elements into the plugin list.
    const flatten = (plugins: unknown[]) => plugins.flatMap((p) => (Array.isArray(p) ? p : [p]));
    for (const plugins of [[metadataFiltersPlugin], [...metadataFiltersPlugin]]) {
      const valid = flatten(plugins) as Array<{ target: string; component: unknown }>;
      expect(valid.every((p) => p.component)).toBe(true);
      expect(valid.map((p) => p.target)).toEqual([
        'OpenSeadragonViewer',
        'AnnotationsOverlay',
        'WindowSideBarAnnotationsPanel',
      ]);
    }
  });
});

describe('mapStateToProps extendFiltersToLinked', () => {
  it('defaults to true and only false turns it off', () => {
    const run = (extendFiltersToLinked: unknown) =>
      mapStateToProps(
        { ...miradorState, config: { ...miradorState.config, scientificAnnotations: { extendFiltersToLinked } } } as never,
        { windowId: 'window-1' },
      ).extendFiltersToLinked;
    expect(run(undefined)).toBe(true);
    expect(run(false)).toBe(false);
  });
});

describe('mapStateToProps filter scopes', () => {
  const page = (id: string) => ({
    type: 'AnnotationPage',
    items: [{ id, type: 'Annotation', metadata: [{ label: { en: ['Type'] }, value: { en: ['a'] } }] }],
  });
  const bookState = (): MiradorState => ({
    windows: { w: { id: 'w', manifestId: 'm', canvasId: 'A', visibleCanvases: ['A', 'B'] } },
    manifests: {
      m: { id: 'm', json: { items: [{ id: 'A', type: 'Canvas' }, { id: 'B', type: 'Canvas', label: { en: ['Verso'] } }] } },
    },
    annotations: { B: { r: { json: page('b1') } } },
    config: {},
    workspace: {},
  });

  it('lists one scope per visible canvas, with resources and manifest label', () => {
    const props = mapStateToProps(bookState(), { windowId: 'w' });
    expect(props.canvasId).toBe('A');
    expect(props.filterScopes!.map((s) => s.canvasId)).toEqual(['A', 'B']);
    expect(Object.keys(props.filterScopes![0].annotationResources)).toEqual([]);
    expect(Object.keys(props.filterScopes![1].annotationResources)).toEqual(['b1']);
    expect(props.filterScopes![1].label).toEqual({ en: ['Verso'] });
  });

  it('returns the same array while the inputs are unchanged', () => {
    const state = bookState();
    const a = mapStateToProps(state, { windowId: 'w' }).filterScopes;
    const b = mapStateToProps({ ...state, config: { language: 'fr' } }, { windowId: 'w' }).filterScopes;
    expect(b).toBe(a);
  });

  it('returns one scope for canvasId in single view', () => {
    const props = mapStateToProps(miradorState, { windowId: 'window-1' });
    expect(props.filterScopes!.map((s) => s.canvasId)).toEqual(['canvas-1']);
  });
});
