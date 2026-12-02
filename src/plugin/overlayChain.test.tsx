import { describe, it, expect, afterEach } from 'vitest';
import { render, act, cleanup } from '@testing-library/react';
import { filterLists, useFilterRevision } from './overlayChain';
import { filtersStore } from '../state/filtersStore';

describe('filterLists', () => {
  const lists = [{ resources: [{ id: 'a' }, { id: 'b' }] }, { resources: [{ id: 'c' }] }];

  it('returns the input array when nothing is dropped', () => {
    expect(filterLists(lists, () => true)).toBe(lists);
  });
  it('copies only the changed lists, prototype-linked, without mutating the input', () => {
    const out = filterLists(lists, (r) => r.id !== 'a');
    expect(out).not.toBe(lists);
    expect(out[0].resources).toEqual([{ id: 'b' }]);
    expect(out[1]).toBe(lists[1]);
    expect(Object.getPrototypeOf(out[0])).toBe(lists[0]);
    expect(lists[0].resources).toHaveLength(2);
  });
  it('tolerates lists without resources and non-array input', () => {
    const odd = [{}, undefined as never];
    expect(filterLists(odd, () => false)).toBe(odd);
    expect(filterLists(undefined as never, () => true)).toBeUndefined();
  });
  it('runs the predicate once per resource', () => {
    let calls = 0;
    filterLists(lists, () => (calls++, true));
    expect(calls).toBe(3);
  });
});

describe('useFilterRevision', () => {
  afterEach(() => {
    cleanup();
    filtersStore.clearWindow('rev-w');
  });
  const Probe = ({ seen }: { seen: number[] }) => {
    seen.push(useFilterRevision('rev-w'));
    return null;
  };
  const items = [{ id: 'a', metadata: [{ label: { en: ['k'] }, value: { en: ['v'] } }] }];

  it('changes on filter events of its window and ignores UI-only ones', () => {
    const seen: number[] = [];
    render(<Probe seen={seen} />);
    const start = seen.at(-1)!;
    act(() => filtersStore.initializeFromAnnotations('rev-w', 'c', items as never, true, ['en']));
    const afterInit = seen.at(-1)!;
    expect(afterInit).not.toBe(start);
    act(() => filtersStore.toggleGroupExpanded('rev-w', 'c', 'meta:k'));
    expect(seen.at(-1)).toBe(afterInit);
    act(() => filtersStore.initializeFromAnnotations('other-w', 'c', items as never, true, ['en']));
    expect(seen.at(-1)).toBe(afterInit);
    filtersStore.clearWindow('other-w');
  });
});
