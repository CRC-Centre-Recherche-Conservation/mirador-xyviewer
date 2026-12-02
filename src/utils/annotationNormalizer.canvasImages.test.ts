import { describe, it, expect } from 'vitest';
import { canvasImageUrl, canvasThumbnailUrl, manifestCanvasImages, type RawCanvas } from './annotationNormalizer';

describe('canvasImageUrl', () => {
  describe('IIIF Presentation 3.0', () => {
    it('should extract image URL from body with id property', () => {
      const canvas: RawCanvas = {
        id: 'canvas-1',
        items: [
          {
            items: [
              {
                body: { id: 'https://example.com/image.jpg' },
              },
            ],
          },
        ],
      };

      const url = canvasImageUrl(canvas);

      expect(url).toBe('https://example.com/image.jpg');
    });

    it('should extract image URL from array body', () => {
      const canvas: RawCanvas = {
        id: 'canvas-1',
        items: [
          {
            items: [
              {
                body: [{ id: 'https://example.com/image1.jpg' }, { id: 'https://example.com/image2.jpg' }],
              },
            ],
          },
        ],
      };

      const url = canvasImageUrl(canvas);

      expect(url).toBe('https://example.com/image1.jpg');
    });

    it('should return null for empty items', () => {
      const canvas: RawCanvas = {
        id: 'canvas-1',
        items: [],
      };

      const url = canvasImageUrl(canvas);

      expect(url).toBeNull();
    });

    it('should return null for items without body', () => {
      const canvas: RawCanvas = {
        id: 'canvas-1',
        items: [
          {
            items: [{}],
          },
        ],
      };

      const url = canvasImageUrl(canvas);

      expect(url).toBeNull();
    });
  });

  describe('IIIF Presentation 2.0', () => {
    it('should extract image URL from resource string', () => {
      const canvas: RawCanvas = {
        '@id': 'canvas-1',
        images: [
          {
            resource: 'https://example.com/image.jpg',
          },
        ],
      };

      const url = canvasImageUrl(canvas);

      expect(url).toBe('https://example.com/image.jpg');
    });

    it('should extract image URL from resource @id property', () => {
      const canvas: RawCanvas = {
        '@id': 'canvas-1',
        images: [
          {
            resource: { '@id': 'https://example.com/image.jpg' },
          },
        ],
      };

      const url = canvasImageUrl(canvas);

      expect(url).toBe('https://example.com/image.jpg');
    });

    it('should extract image URL from resource id property', () => {
      const canvas: RawCanvas = {
        '@id': 'canvas-1',
        images: [
          {
            resource: { id: 'https://example.com/image.jpg' },
          },
        ],
      };

      const url = canvasImageUrl(canvas);

      expect(url).toBe('https://example.com/image.jpg');
    });

    it('should prefer @id over id in resource', () => {
      const canvas: RawCanvas = {
        '@id': 'canvas-1',
        images: [
          {
            resource: {
              '@id': 'https://example.com/preferred.jpg',
              id: 'https://example.com/fallback.jpg',
            },
          },
        ],
      };

      const url = canvasImageUrl(canvas);

      expect(url).toBe('https://example.com/preferred.jpg');
    });

    it('should return null for empty images array', () => {
      const canvas: RawCanvas = {
        '@id': 'canvas-1',
        images: [],
      };

      const url = canvasImageUrl(canvas);

      expect(url).toBeNull();
    });

    it('should return null for images without resource', () => {
      const canvas: RawCanvas = {
        '@id': 'canvas-1',
        images: [{}],
      };

      const url = canvasImageUrl(canvas);

      expect(url).toBeNull();
    });
  });

  it('should return null for canvas without items or images', () => {
    const canvas: RawCanvas = {
      id: 'canvas-1',
    };

    const url = canvasImageUrl(canvas);

    expect(url).toBeNull();
  });
});

describe('canvasThumbnailUrl', () => {
  it('should extract thumbnail URL from string', () => {
    const canvas: RawCanvas = {
      id: 'canvas-1',
      thumbnail: 'https://example.com/thumb.jpg',
    };

    const url = canvasThumbnailUrl(canvas);

    expect(url).toBe('https://example.com/thumb.jpg');
  });

  it('should extract thumbnail URL from array of strings', () => {
    const canvas: RawCanvas = {
      id: 'canvas-1',
      thumbnail: ['https://example.com/thumb1.jpg', 'https://example.com/thumb2.jpg'],
    };

    const url = canvasThumbnailUrl(canvas);

    expect(url).toBe('https://example.com/thumb1.jpg');
  });

  it('should extract thumbnail URL from array of objects with id', () => {
    const canvas: RawCanvas = {
      id: 'canvas-1',
      thumbnail: [{ id: 'https://example.com/thumb.jpg' }],
    };

    const url = canvasThumbnailUrl(canvas);

    expect(url).toBe('https://example.com/thumb.jpg');
  });

  it('should extract thumbnail URL from array of objects with @id', () => {
    const canvas: RawCanvas = {
      id: 'canvas-1',
      thumbnail: [{ '@id': 'https://example.com/thumb.jpg' }],
    };

    const url = canvasThumbnailUrl(canvas);

    expect(url).toBe('https://example.com/thumb.jpg');
  });

  it('should extract thumbnail URL from object with id', () => {
    const canvas: RawCanvas = {
      id: 'canvas-1',
      thumbnail: { id: 'https://example.com/thumb.jpg' },
    };

    const url = canvasThumbnailUrl(canvas);

    expect(url).toBe('https://example.com/thumb.jpg');
  });

  it('should extract thumbnail URL from object with @id', () => {
    const canvas: RawCanvas = {
      id: 'canvas-1',
      thumbnail: { '@id': 'https://example.com/thumb.jpg' },
    };

    const url = canvasThumbnailUrl(canvas);

    expect(url).toBe('https://example.com/thumb.jpg');
  });

  it('should prefer id over @id in object', () => {
    const canvas: RawCanvas = {
      id: 'canvas-1',
      thumbnail: {
        id: 'https://example.com/preferred.jpg',
        '@id': 'https://example.com/fallback.jpg',
      },
    };

    const url = canvasThumbnailUrl(canvas);

    expect(url).toBe('https://example.com/preferred.jpg');
  });

  it('should return null for canvas without thumbnail', () => {
    const canvas: RawCanvas = {
      id: 'canvas-1',
    };

    const url = canvasThumbnailUrl(canvas);

    expect(url).toBeNull();
  });

  it('should return null for empty thumbnail array', () => {
    const canvas: RawCanvas = {
      id: 'canvas-1',
      thumbnail: [],
    };

    const url = canvasThumbnailUrl(canvas);

    expect(url).toBeNull();
  });

  it('should return null for thumbnail object without id properties', () => {
    const canvas: RawCanvas = {
      id: 'canvas-1',
      thumbnail: {} as { id?: string; '@id'?: string },
    };

    const url = canvasThumbnailUrl(canvas);

    expect(url).toBeNull();
  });
});

describe('manifestCanvasImages', () => {
  const v3 = (id: string, image: string): RawCanvas => ({ id, items: [{ items: [{ body: { id: image } }] }] });

  it('lists the canvases that carry an image, with their position', () => {
    const out = manifestCanvasImages({ items: [v3('c1', 'https://x.example/1.jpg'), { id: 'empty' }, v3('c3', 'https://x.example/3.jpg')] });
    expect(out.map((c) => [c.id, c.index, c.imageUrl])).toEqual([
      ['c1', 0, 'https://x.example/1.jpg'],
      ['c3', 2, 'https://x.example/3.jpg'],
    ]);
  });

  it('reads Presentation 2 sequences, with `@id` and one index per sequence', () => {
    const out = manifestCanvasImages({
      sequences: [{ canvases: [{ '@id': 'c1', label: 'one', images: [{ resource: { '@id': 'https://x.example/1.jpg' } }], thumbnail: 'https://x.example/t.jpg' }] }],
    });
    expect(out).toEqual([{ id: 'c1', label: 'one', index: 0, imageUrl: 'https://x.example/1.jpg', thumbnailUrl: 'https://x.example/t.jpg' }]);
  });

  it('gives nothing for a missing manifest and leaves a canvas without id unnamed', () => {
    expect(manifestCanvasImages(null)).toEqual([]);
    expect(manifestCanvasImages({ items: [{ items: [{ items: [{ body: { id: 'https://x.example/1.jpg' } }] }] }] })[0].id).toBeUndefined();
  });
});
