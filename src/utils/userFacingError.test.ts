import { describe, it, expect, vi, afterEach } from 'vitest';
import { redactUrl, redactMessage, logFailure } from './userFacingError';

afterEach(() => vi.restoreAllMocks());

describe('redactUrl', () => {
  it('drops query, fragment and credentials', () => {
    expect(redactUrl('https://u:p@ex.org/a/b.csv?token=S#f')).toBe('https://ex.org/a/b.csv');
  });
  it.each([
    ['data:text/csv;base64,SECRET', 'data:[redacted]'],
    ['javascript:alert(1)', 'javascript:[redacted]'],
    ['blob:https://ex.org/uuid-SECRET', 'blob:[redacted]'],
  ])('fully redacts %s', (url, out) => {
    expect(redactUrl(url)).toBe(out);
  });
  it('caps a long URL', () => {
    const out = redactUrl(`https://ex.org/${'a'.repeat(500)}`);
    expect(out.length).toBe(201);
    expect(out.endsWith('…')).toBe(true);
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

describe('logFailure message', () => {
  it('redacts a URL embedded in the error message (login timeout)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    logFailure('sign-in did not complete', { error: new Error('IIIF Auth token request timed out: https://a.org/token?x=SECRET') });
    expect(JSON.stringify(warn.mock.calls)).not.toContain('SECRET');
    expect(warn.mock.calls[0][1]).toMatchObject({ message: 'IIIF Auth token request timed out: https://a.org/token' });
  });
});

describe('redactMessage', () => {
  it('redacts URLs inside an error message', () => {
    const out = redactMessage(new Error('timed out: https://ex.org/token?sig=SECRET now'));
    expect(out).toBe('timed out: https://ex.org/token now');
  });
});
