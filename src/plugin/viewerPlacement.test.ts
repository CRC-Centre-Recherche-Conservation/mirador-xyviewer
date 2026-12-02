import { describe, it, expect, vi, afterEach } from 'vitest';

const world = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock('mirador', () => ({
  OSDReferences: { get: () => undefined },
  getCurrentCanvasWorld: () => world.current,
}));

import { canvasPlacement, fitWorldBox } from './viewerPlacement';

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

describe('fitWorldBox', () => {
  class Rect {
    x = 0;
    y = 0;
    width = 1;
    height = 1;
    degrees = 0;
    getCenter() {
      return { x: this.x + this.width / 2, y: this.y + this.height / 2 };
    }
  }
  const viewport = () => {
    const fitBoundsWithConstraints = vi.fn();
    return { fitBoundsWithConstraints, getBounds: () => new Rect(), viewportToViewerElementCoordinates: (p: { x: number; y: number }) => p };
  };

  it("frames the box through the viewer's own fit, with a real OpenSeadragon rect", () => {
    const v = viewport();
    expect(fitWorldBox(v, [100, 200, 300, 400])).toBe(true);
    const [rect, immediately] = v.fitBoundsWithConstraints.mock.calls[0] as [Rect, boolean];
    expect(rect).toBeInstanceOf(Rect);
    expect(rect).toMatchObject({ x: 100, y: 200, width: 300, height: 400, degrees: 0 });
    expect(rect.getCenter()).toEqual({ x: 250, y: 400 });
    expect(immediately).toBe(false);
  });

  it('declines without the viewer API, for an empty box, or when the viewer throws', () => {
    expect(fitWorldBox(undefined, [0, 0, 10, 10])).toBe(false);
    expect(fitWorldBox({ viewportToViewerElementCoordinates: (p) => p }, [0, 0, 10, 10])).toBe(false);
    const v = viewport();
    expect(fitWorldBox(v, [0, 0, 0, 10])).toBe(false);
    expect(fitWorldBox(v, [0, 0, NaN, 10])).toBe(false);
    expect(v.fitBoundsWithConstraints).not.toHaveBeenCalled();
    v.fitBoundsWithConstraints.mockImplementation(() => {
      throw new Error('destroyed');
    });
    expect(fitWorldBox(v, [0, 0, 10, 10])).toBe(false);
  });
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
