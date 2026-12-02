import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';

/** Annotations Mirador lists per canvas (the page's canvas, whatever each annotation targets). */
const listed = vi.hoisted(() => ({ byCanvas: {} as Record<string, Array<{ id: string }>>, calls: 0 }));
vi.mock('mirador', () => ({
  getAnnotationResourcesByMotivationForCanvas: (_state: unknown, { canvasId }: { canvasId: string }) => {
    listed.calls++;
    return listed.byCanvas[canvasId] ?? [];
  },
}));

import {
  listedAnnotationCount,
  mapStateToProps,
  MetadataFilterCountPluginComponent,
  metadataFilterCountPlugin,
} from './MetadataFilterCountPlugin';
import { filtersStore } from '../state/filtersStore';

const ids = (...list: string[]) => list.map((id) => ({ id }));
const meta = (id: string, kind: string) => ({
  id,
  metadata: [{ label: { en: ['Kind'] }, value: { en: [kind] } }],
});

/** Filters of (w1, canvas) hiding the annotations of kind "b". */
function hideKindB(canvasId = 'c1') {
  filtersStore.initializeFromAnnotations('w1', canvasId, [meta('a', 'a'), meta('b', 'b'), meta('b2', 'b')], true, ['en']);
  const group = filtersStore.getGroups('w1', canvasId)[0];
  filtersStore.toggleFacet('w1', canvasId, group.key, 'b');
}

const Target = (props: { annotationCount?: number }) => <p>count {String(props.annotationCount)}</p>;
const store = createStore(() => ({}));
const mount = (extra: Record<string, unknown> = {}, targetExtra: Record<string, unknown> = {}) =>
  render(
    <Provider store={store}>
      <MetadataFilterCountPluginComponent
        targetProps={{ windowId: 'w1', annotationCount: 3, canvasIds: ['c1'], id: 'cw', ...targetExtra }}
        TargetComponent={Target as never}
        {...extra}
      />
    </Provider>,
  );

afterEach(() => {
  cleanup();
  filtersStore.clearFilters('w1', 'c1');
  filtersStore.clearFilters('w1', 'c2');
  listed.byCanvas = {};
  listed.calls = 0;
});

describe('listedAnnotationCount', () => {
  it('leaves out the ids the filter hides, except the selected one', () => {
    expect(listedAnnotationCount(['a', 'b', 'b2'], new Set(['b', 'b2']))).toBe(1);
    expect(listedAnnotationCount(['a', 'b', 'b2'], new Set(['b', 'b2']), 'b')).toBe(2);
    expect(listedAnnotationCount(['a', 'b'], undefined)).toBe(2);
  });
});

describe('MetadataFilterCountPluginComponent', () => {
  it("passes Mirador's count through, without reading the lists, while nothing is filtered", () => {
    listed.byCanvas = { c1: ids('a', 'b', 'b2') };
    mount();
    expect(screen.getByText('count 3')).toBeInTheDocument();
    expect(listed.calls).toBe(0);
  });

  it('counts the listed annotations once the filter hides some, and follows the store', () => {
    listed.byCanvas = { c1: ids('a', 'b', 'b2') };
    mount();
    act(() => hideKindB());
    expect(screen.getByText('count 1')).toBeInTheDocument();
    act(() => filtersStore.resetAll('w1', 'c1'));
    expect(screen.getByText('count 3')).toBeInTheDocument();
  });

  it('still counts a hidden annotation that is listed because it is selected', () => {
    listed.byCanvas = { c1: ids('a', 'b', 'b2') };
    hideKindB();
    mount({ selectedAnnotationId: 'b' });
    expect(screen.getByText('count 2')).toBeInTheDocument();
  });

  it('applies the hidden ids of the canvas that lists an annotation, on every visible canvas', () => {
    // "b" is hidden on c1 only: the "b" listed under c2 stays counted.
    listed.byCanvas = { c1: ids('a', 'b', 'b2'), c2: ids('b', 'z') };
    hideKindB('c1');
    mount({}, { canvasIds: ['c1', 'c2'], annotationCount: 5 });
    expect(screen.getByText('count 3')).toBeInTheDocument();
  });

  it("keeps Mirador's count when the lists cannot be read", () => {
    hideKindB();
    render(
      <MetadataFilterCountPluginComponent
        targetProps={{ windowId: 'w1', annotationCount: 3, canvasIds: ['c1'] }}
        TargetComponent={Target as never}
      />,
    );
    expect(screen.getByText('count 3')).toBeInTheDocument();
  });

  it('passes the count through the rest of the wrap chain', () => {
    listed.byCanvas = { c1: ids('a', 'b', 'b2') };
    hideKindB();
    const Inner = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
    render(
      <Provider store={store}>
        <MetadataFilterCountPluginComponent
          targetProps={{ windowId: 'w1', annotationCount: 3, canvasIds: ['c1'] }}
          TargetComponent={Target as never}
        >
          <Inner {...({ targetProps: { annotationCount: 3 }, annotationCount: 3 } as object)}>
            <Target annotationCount={3} />
          </Inner>
        </MetadataFilterCountPluginComponent>
      </Provider>,
    );
    expect(screen.getByText('count 1')).toBeInTheDocument();
  });
});

describe('plugin definition', () => {
  it("wraps Mirador's annotations panel", () => {
    expect(metadataFilterCountPlugin.target).toBe('WindowSideBarAnnotationsPanel');
    expect(metadataFilterCountPlugin.mode).toBe('wrap');
  });

  it('maps the selection and a stable handle on the annotations of the visible canvases', () => {
    const pagesC1 = {};
    const state = { windows: { w1: { selectedAnnotationId: 'a' } }, annotations: { c1: pagesC1 } };
    const own = { targetProps: { windowId: 'w1', canvasIds: ['c1', 'c2'] } };
    const first = mapStateToProps(state as never, own);
    expect(first.selectedAnnotationId).toBe('a');
    expect(first.annotationSources).toEqual([pagesC1, undefined]);
    // Unrelated store changes keep the same handle; new annotations give a new one.
    expect(mapStateToProps({ ...state, viewers: {} } as never, own).annotationSources).toBe(first.annotationSources);
    expect(mapStateToProps({ ...state, annotations: { c1: {} } } as never, own).annotationSources).not.toBe(first.annotationSources);
  });
});
