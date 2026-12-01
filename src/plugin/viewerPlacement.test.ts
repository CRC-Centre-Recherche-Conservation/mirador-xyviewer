import { describe, it, expect, vi, afterEach } from 'vitest';

const world = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock('mirador', () => ({
  OSDReferences: { get: () => undefined },
  getCurrentCanvasWorld: () => world.current,
}));

import { canvasPlacement } from './viewerPlacement';

afterEach(() => {
  world.current = undefined;
});

/** Book view: a 4000 px wide canvas drawn 2000 world px wide, right of another one. */
const bookWorld = (extra: object = {}) => ({
  canvasIds: ['a', 'b'],
  canvases: [
    { id: 'a', getWidth: () => 2000 },
    { id: 'b', getWidth: () => 4000 },
  ],
  canvasToWorldCoordinates: (id: string) => (id === 'b' ? [2000, 0, 2000, 3000] : [0, 0, 2000, 3000]),
  ...extra,
});

describe('canvasPlacement', () => {
  it("uses Mirador's canvasScale when the world has it", () => {
    world.current = bookWorld({ canvasScale: (id: string) => (id === 'b' ? 0.25 : 1) });
    expect(canvasPlacement({}, 'w', 'b')).toEqual({ x: 2000, y: 0, scale: 0.25 });
  });

  it('derives the scale from the drawn width on Mirador builds without canvasScale', () => {
    world.current = bookWorld();
    expect(canvasPlacement({}, 'w', 'b')).toEqual({ x: 2000, y: 0, scale: 0.5 });
    expect(canvasPlacement({}, 'w', 'a')).toEqual({ x: 0, y: 0, scale: 1 });
  });

  it('falls back to 1 when the canvas width is unknown, and to nothing for a canvas not shown', () => {
    world.current = { canvasIds: ['a'], canvasToWorldCoordinates: () => [0, 0, 2000, 3000] };
    expect(canvasPlacement({}, 'w', 'a')).toEqual({ x: 0, y: 0, scale: 1 });
    expect(canvasPlacement({}, 'w', 'z')).toBeUndefined();
    world.current = undefined;
    expect(canvasPlacement({}, 'w', 'a')).toBeUndefined();
  });
});
