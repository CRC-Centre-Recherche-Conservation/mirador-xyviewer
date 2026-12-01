import { describe, it, expect, vi, afterEach } from 'vitest';
import { redactUrl, logFailure } from './userFacingError';

afterEach(() => vi.restoreAllMocks());

describe('redactUrl', () => {
  it('drops query, fragment and credentials', () => {
    expect(redactUrl('https://u:p@ex.org/a/b.csv?token=S#f')).toBe('https://ex.org/a/b.csv');
  });
  it('does not echo an unparseable value', () => {
    expect(redactUrl('not a url?token=S')).toBe('[invalid url]');
  });
});

describe('logFailure', () => {
  it('logs one prefixed warn with a redacted URL and the carried status', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    logFailure('thing failed', {
      url: 'https://ex.org/x?sig=SECRET',
      error: Object.assign(new TypeError('boom'), { status: 502 }),
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toBe('[XYViewer] thing failed');
    expect(warn.mock.calls[0][1]).toMatchObject({ status: 502, error: 'TypeError', url: 'https://ex.org/x' });
    expect(JSON.stringify(warn.mock.calls)).not.toContain('SECRET');
  });
});
