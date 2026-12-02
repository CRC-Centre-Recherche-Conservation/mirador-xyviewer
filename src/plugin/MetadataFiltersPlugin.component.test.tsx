import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { MetadataFiltersPluginComponent } from './MetadataFiltersPlugin';
import { filtersStore } from '../state/filtersStore';

const meta = (value: string) => [{ label: { en: ['Type'] }, value: { en: [value] } }];
const annos = (...ids: string[]) =>
  Object.fromEntries(ids.map((id, i) => [id, { id, type: 'Annotation', metadata: meta(i % 2 ? 'b' : 'a') }]));

describe('MetadataFiltersPluginComponent hidden count', () => {
  beforeEach(() => filtersStore.clearWindow('w1'));

  it('keeps the hidden count when returning to an already-filtered canvas (A -> B -> A)', () => {
    const resA = annos('a1', 'a2', 'a3');
    const resB = annos('b1');
    const ui = (canvasId: string, resources: object) => (
      <MetadataFiltersPluginComponent
        windowId="w1"
        canvasId={canvasId}
        annotationResources={resources as never}
      />
    );

    const { rerender } = render(ui('A', resA));
    act(() => {
      const [group] = filtersStore.getGroups('w1', 'A');
      filtersStore.deselectAll('w1', 'A', group.key);
      filtersStore.updateHiddenAnnotations('w1', 'A', Object.values(resA) as never);
    });
    const badge = () => document.querySelector('.MuiBadge-badge:not(.MuiBadge-invisible)')?.textContent;
    const hiddenA = filtersStore.getHiddenAnnotationIds('w1', 'A').size;
    expect(hiddenA).toBeGreaterThan(0);
    expect(badge()).toBe(String(hiddenA));

    rerender(ui('B', resB));
    expect(badge()).toBeUndefined();

    rerender(ui('A', resA));
    expect(badge()).toBe(String(hiddenA));
    expect(screen.getByRole('button', { name: /^Filter annotations/ })).toBeTruthy();
  });
});

describe('MetadataFiltersPluginComponent filter button', () => {
  beforeEach(() => filtersStore.clearWindow('w2'));

  it('stays disabled when the host hid every group the canvas has', () => {
    render(
      <MetadataFiltersPluginComponent
        windowId="w2"
        canvasId="A"
        annotationResources={annos('a1') as never}
        hiddenFilterGroups={['Type']}
      />,
    );
    expect(screen.getByRole('button', { name: /^Filter annotations/ })).toBeDisabled();
  });

  it('is enabled when a group remains', () => {
    render(<MetadataFiltersPluginComponent windowId="w2" canvasId="A" annotationResources={annos('a1') as never} />);
    expect(screen.getByRole('button', { name: /^Filter annotations/ })).toBeEnabled();
  });
});

describe('MetadataFiltersPluginComponent book view (filter scopes)', () => {
  beforeEach(() => filtersStore.clearWindow('w3'));
  const scope = (canvasId: string, resources: object, label?: object) => ({
    canvasId,
    annotationResources: resources as never,
    label: label as never,
  });
  const ui = (scopes: ReturnType<typeof scope>[]) => (
    <MetadataFiltersPluginComponent
      windowId="w3"
      canvasId={scopes[0].canvasId}
      annotationResources={scopes[0].annotationResources}
      filterScopes={scopes}
    />
  );
  const filterButton = () => screen.getByRole('button', { name: /^Filter annotations/ });

  it('enables the button and filters the right page when only it has annotations', () => {
    render(ui([scope('A', {}), scope('B', annos('b1', 'b2'))]));
    expect(filterButton()).toBeEnabled();
    expect(filtersStore.getGroups('w3', 'B').length).toBeGreaterThan(0);
    fireEvent.click(filterButton());
    expect(screen.queryByTestId('filter-scope-caption')).toBeNull();
    const [group] = filtersStore.getGroups('w3', 'B');
    act(() => {
      filtersStore.deselectAll('w3', 'B', group.key);
      filtersStore.updateHiddenAnnotations('w3', 'B', Object.values(annos('b1', 'b2')) as never);
    });
    expect(filtersStore.getHiddenAnnotationIds('w3', 'B').size).toBeGreaterThan(0);
    expect(filtersStore.getHiddenAnnotationIds('w3', 'A').size).toBe(0);
  });

  it('shows a caption per page, sums the badge and resets both', () => {
    render(ui([scope('A', annos('a1', 'a2'), { en: ['Recto'] }), scope('B', annos('b1', 'b2'))]));
    fireEvent.click(filterButton());
    expect(screen.getByText('Recto')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    act(() => {
      for (const c of ['A', 'B']) {
        const [group] = filtersStore.getGroups('w3', c);
        filtersStore.deselectAll('w3', c, group.key);
        filtersStore.updateHiddenAnnotations('w3', c, Object.values(annos(`${c.toLowerCase()}1`, `${c.toLowerCase()}2`)) as never);
      }
    });
    const hidden = ['A', 'B'].map((c) => filtersStore.getHiddenAnnotationIds('w3', c).size);
    expect(hidden.every((n) => n > 0)).toBe(true);
    const total = hidden[0] + hidden[1];
    expect(document.querySelector('.MuiBadge-badge:not(.MuiBadge-invisible)')?.textContent).toBe(String(total));
    expect(screen.getByText(`${total} hidden`)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset all filters' }));
    expect(filtersStore.getHiddenAnnotationIds('w3', 'A').size).toBe(0);
    expect(filtersStore.getHiddenAnnotationIds('w3', 'B').size).toBe(0);
  });
});
