/**
 * Branch-focused tests for the dataset fetcher (Pattern A′ — async/streaming).
 *
 * Every error/guard path is exercised: URL/MIME validation, cache hit,
 * pending-request dedup, HTTP errors, server Content-Type mismatch,
 * Content-Length and streamed-size limits, missing body, and abort.
 *
 * datasetParser and datasetCache are mocked so these tests isolate the
 * fetcher's own logic; global.fetch is stubbed per test (setup.ts already
 * assigns global.fetch = vi.fn()).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DATASET_ERROR_MESSAGES } from './datasetErrors';
import { MAX_DATASET_SIZE } from '../types/dataset';
import type { SpectrumData } from '../types/dataset';

// --- Mocks -----------------------------------------------------------------
// `parsed` and `cache` are created inside vi.hoisted() so the vi.mock factories
// below — which Vitest hoists above normal top-level statements — can close over
// them without hitting a temporal-dead-zone ReferenceError.
const { parsed, cache } = vi.hoisted(() => {
  const parsed: SpectrumData = {
    id: 'http://example.org/d.csv',
    label: 'L',
    xValues: [1],
    xLabel: 'x',
    series: [{ label: 's', yValues: [1] }],
    mimeType: 'text/csv',
    points: [{ x: 1, y: 1 }],
  };
  const cache = {
    get: vi.fn<(url: string) => SpectrumData | null>(() => null),
    set: vi.fn(),
    getPendingRequest: vi.fn<(url: string) => Promise<SpectrumData> | null>(() => null),
    setPendingRequest: vi.fn(),
  };
  return { parsed, cache };
});

vi.mock('./datasetParser', () => ({
  parseDataset: vi.fn(() => parsed),
}));
vi.mock('./datasetCache', () => ({ datasetCache: cache }));

import { parseDataset } from './datasetParser';
import { fetchDataset, fetchDatasetBlob, configureDatasetRequests, abortFetch, datasetCacheKey } from './datasetFetcher';
import { MAX_DOWNLOAD_SIZE } from '../types/dataset';

// --- Helpers ---------------------------------------------------------------
/** Build a minimal streamed Response stub for performFetch(). */
function streamResponse(
  body: string,
  { ok = true, status = 200, statusText = 'OK', headers = {} as Record<string, string> } = {},
): Response {
  const bytes = new TextEncoder().encode(body);
  let sent = false;
  return {
    ok,
    status,
    statusText,
    headers: { get: (k: string) => headers[k] ?? null },
    body: {
      getReader: () => ({
        read: async () =>
          sent ? { done: true, value: undefined } : ((sent = true), { done: false, value: bytes }),
        cancel: vi.fn(),
      }),
    },
  } as unknown as Response;
}

const URL_OK = 'https://example.org/d.csv';

beforeEach(() => {
  vi.clearAllMocks();
  cache.get.mockReturnValue(null);
  cache.getPendingRequest.mockReturnValue(null);
});

// --- Tests -----------------------------------------------------------------
describe('fetchDataset — validation guards', () => {
  it('rejects a non-http(s) URL', async () => {
    const res = await fetchDataset('ftp://x/y.csv', 'text/csv', 'L');
    expect(res.status).toBe('error');
    expect(res.errorReason).toBe('invalid-url');
  });

  it('rejects a disallowed declared MIME type', async () => {
    const res = await fetchDataset(URL_OK, 'application/pdf', 'L');
    expect(res.status).toBe('error');
    expect(res.errorReason).toBe('unsupported-format');
  });
});

describe('validateDatasetUrl', () => {
  it('says which check failed, keeping valid and error', async () => {
    const { validateDatasetUrl } = await import('./datasetFetcher');
    expect(validateDatasetUrl(URL_OK, 'text/csv')).toEqual({ valid: true });
    expect(validateDatasetUrl('ftp://x/y.csv', 'text/csv')).toMatchObject({ valid: false, reason: 'invalid-url', error: expect.any(String) });
    expect(validateDatasetUrl(URL_OK, 'application/json')).toMatchObject({ valid: false, reason: 'unsupported-format', error: expect.any(String) });
  });
});

describe('fetchDataset — cache and dedup', () => {
  it('returns cached data without fetching', async () => {
    cache.get.mockReturnValue(parsed);
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res).toEqual({ status: 'success', data: parsed });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('keys the cache by URL plus the validated reading', async () => {
    cache.get.mockReturnValue(parsed);
    const reading = { type: 'XYReading', x: { reversed: true } };
    await fetchDataset(URL_OK, 'text/csv', 'L');
    await fetchDataset(URL_OK, 'text/csv', 'L', undefined, undefined, reading);
    await fetchDataset(URL_OK, 'text/csv', 'L', undefined, undefined, 'garbage');
    const keys = cache.get.mock.calls.map(c => c[0]);
    expect(keys[0]).toBe(URL_OK);
    expect(keys[1]).not.toBe(URL_OK);
    expect(keys[1].startsWith(URL_OK)).toBe(true);
    expect(keys[2]).toBe(URL_OK);
  });

  it('awaits a pending request and returns its data', async () => {
    cache.getPendingRequest.mockReturnValue(Promise.resolve(parsed));
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res).toEqual({ status: 'success', data: parsed });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('surfaces an error from a failing pending request', async () => {
    cache.getPendingRequest.mockReturnValue(Promise.reject(new Error('boom')));
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res.errorReason).toBe('unknown');
    expect(res.error).not.toMatch(/boom/);
  });
});

describe('fetchDataset — network and response guards', () => {
  it('fetches, parses, caches, and returns on success', async () => {
    vi.mocked(global.fetch).mockResolvedValue(streamResponse('x,y\n1,2'));
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res).toEqual({ status: 'success', data: parsed });
    expect(cache.set).toHaveBeenCalledWith(URL_OK, parsed);
  });

  it('errors on a non-ok HTTP status', async () => {
    vi.mocked(global.fetch).mockResolvedValue(
      streamResponse('', { ok: false, status: 404, statusText: 'Not Found' }),
    );
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res.status).toBe('error');
    expect(res.error).toBe(DATASET_ERROR_MESSAGES['not-found']);
    expect(res.errorReason).toBe('not-found');
    expect(res.authRequired).toBeFalsy();
  });

  it.each([
    [404, 'not-found'], [410, 'not-found'], [500, 'server'], [503, 'server'],
    [429, 'rate-limited'], [504, 'timeout'], [418, 'unknown'],
  ])('maps HTTP %i to %s without leaking the status', async (status, reason) => {
    vi.mocked(global.fetch).mockResolvedValue(streamResponse('', { ok: false, status, statusText: 'Teapot' }));
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res.errorReason).toBe(reason);
    expect(res.error).toBe(DATASET_ERROR_MESSAGES[reason as keyof typeof DATASET_ERROR_MESSAGES]);
    expect(res.error).not.toMatch(/HTTP|\d{3}|Teapot/);
  });

  it('maps a fetch TypeError to network', async () => {
    vi.mocked(global.fetch).mockRejectedValue(new TypeError('Failed to fetch'));
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res.errorReason).toBe('network');
  });

  it('maps a TimeoutError to timeout', async () => {
    const e = new Error('t');
    e.name = 'TimeoutError';
    vi.mocked(global.fetch).mockRejectedValue(e);
    expect((await fetchDataset(URL_OK, 'text/csv', 'L')).errorReason).toBe('timeout');
  });

  it('maps a parse failure to unsupported-format', async () => {
    vi.mocked(global.fetch).mockResolvedValue(streamResponse('x'));
    vi.mocked(parseDataset).mockImplementationOnce(() => {
      throw new Error('Dataset is empty');
    });
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res.errorReason).toBe('unsupported-format');
    expect(res.error).not.toMatch(/empty/);
  });

  it('maps an invalid URL to invalid-url', async () => {
    const res = await fetchDataset('javascript:alert(1)', 'text/csv', 'L');
    expect(res.errorReason).toBe('invalid-url');
  });

  it('logs once per failure with the URL stripped of query and fragment', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(global.fetch).mockResolvedValue(
      streamResponse('', { ok: false, status: 404, statusText: 'Not Found' }),
    );
    await fetchDataset('http://example.org/d.csv?token=SECRET#frag', 'text/csv', 'L');
    expect(warn).toHaveBeenCalledTimes(1);
    const [prefix, detail] = warn.mock.calls[0];
    expect(prefix).toMatch(/^\[XYViewer\]/);
    expect(detail).toMatchObject({
      reason: 'not-found', status: 404, statusText: 'Not Found', url: 'http://example.org/d.csv',
    });
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/SECRET|frag/);
    warn.mockRestore();
  });

  it('does not log twice when a pending request fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    cache.getPendingRequest.mockReturnValue(Promise.reject(new TypeError('x')));
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res.errorReason).toBe('network');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('errors when the server Content-Type is not allowed', async () => {
    vi.mocked(global.fetch).mockResolvedValue(
      streamResponse('x', { headers: { 'Content-Type': 'application/pdf' } }),
    );
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res.status).toBe('error');
    expect(res.errorReason).toBe('unsupported-format');
    expect(res.error).not.toMatch(/Content-Type/);
  });

  it('errors when Content-Length exceeds the max', async () => {
    vi.mocked(global.fetch).mockResolvedValue(
      streamResponse('x', { headers: { 'Content-Length': String(MAX_DATASET_SIZE + 1) } }),
    );
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res.status).toBe('error');
    expect(res.errorReason).toBe('too-large');
  });

  it('errors when the streamed body exceeds the max', async () => {
    // One chunk larger than the limit triggers the in-stream guard + reader.cancel().
    const big = 'a'.repeat(MAX_DATASET_SIZE + 1);
    vi.mocked(global.fetch).mockResolvedValue(streamResponse(big));
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res.status).toBe('error');
    expect(res.errorReason).toBe('too-large');
  });

  it('errors when the response has no readable body', async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      headers: { get: () => null },
      body: null,
    } as unknown as Response);
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res.status).toBe('error');
    expect(res.errorReason).toBe('unknown');
  });

  it('maps an AbortError to "Request aborted"', async () => {
    const abort = new Error('aborted');
    abort.name = 'AbortError';
    vi.mocked(global.fetch).mockRejectedValue(abort);
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res).toEqual({ status: 'error', error: 'Request aborted' });
  });

  it('does not log an abort', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const abort = new Error('aborted');
    abort.name = 'AbortError';
    vi.mocked(global.fetch).mockRejectedValue(abort);
    await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('fetchDataset — waiter of an aborted request', () => {
  it('fetches on its own instead of reporting "Request aborted"', async () => {
    const aborted = Promise.reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    aborted.catch(() => {});
    cache.getPendingRequest.mockReturnValueOnce(aborted);
    vi.mocked(global.fetch).mockResolvedValue(streamResponse('x,y\n1,2\n3,4'));
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res.status).toBe('success');
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});

describe('fetchDataset — abort per reading', () => {
  it('aborting one reading of a URL leaves the other request running', async () => {
    const signals: AbortSignal[] = [];
    vi.mocked(global.fetch).mockImplementation(
      (_u, init) =>
        new Promise((_res, rej) => {
          const s = (init as RequestInit).signal as AbortSignal;
          signals.push(s);
          s.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })));
        })
    );
    const a = { type: 'XYReading', x: { reversed: true } };
    const b = { type: 'XYReading', x: { reversed: false } };
    const pa = fetchDataset(URL_OK, 'text/csv', 'L', undefined, undefined, a);
    const pb = fetchDataset(URL_OK, 'text/csv', 'L', undefined, undefined, b);
    await new Promise((r) => setTimeout(r, 0));
    expect(signals).toHaveLength(2);
    abortFetch(datasetCacheKey(URL_OK, a));
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);
    abortFetch(datasetCacheKey(URL_OK, b));
    await Promise.all([pa, pb]);
  });
});

describe('fetchDataset — IIIF Auth request options', () => {
  /** RequestInit passed to the most recent global.fetch call. */
  const lastInit = () =>
    (vi.mocked(global.fetch).mock.calls.at(-1)?.[1] ?? {}) as RequestInit & {
      headers: Record<string, string>;
    };

  // Reset the module-level provider so cases don't leak into one another.
  afterEach(() => configureDatasetRequests(undefined));

  it('omits credentials and sends no auth header by default', async () => {
    vi.mocked(global.fetch).mockResolvedValue(streamResponse('x,y\n1,2'));
    await fetchDataset(URL_OK, 'text/csv', 'L');
    const init = lastInit();
    expect(init.credentials).toBe('omit');
    expect(init.headers.Authorization).toBeUndefined();
  });

  it('applies credentials and headers from a registered provider', async () => {
    vi.mocked(global.fetch).mockResolvedValue(streamResponse('x,y\n1,2'));
    configureDatasetRequests(() => ({
      credentials: 'include',
      headers: { Authorization: 'Bearer abc' },
    }));
    await fetchDataset(URL_OK, 'text/csv', 'L');
    const init = lastInit();
    expect(init.credentials).toBe('include');
    expect(init.headers.Authorization).toBe('Bearer abc');
    // The Accept header is preserved alongside the injected ones.
    expect(init.headers.Accept).toContain('text/csv');
  });

  it('awaits an async provider', async () => {
    vi.mocked(global.fetch).mockResolvedValue(streamResponse('x,y\n1,2'));
    configureDatasetRequests(async () => ({ headers: { Authorization: 'Bearer async' } }));
    await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(lastInit().headers.Authorization).toBe('Bearer async');
  });

  it('lets per-call options override the provider', async () => {
    vi.mocked(global.fetch).mockResolvedValue(streamResponse('x,y\n1,2'));
    configureDatasetRequests(() => ({
      credentials: 'include',
      headers: { Authorization: 'Bearer provider' },
    }));
    await fetchDataset(URL_OK, 'text/csv', 'L', {
      credentials: 'same-origin',
      headers: { Authorization: 'Bearer percall' },
    });
    const init = lastInit();
    expect(init.credentials).toBe('same-origin');
    expect(init.headers.Authorization).toBe('Bearer percall');
  });

  it('passes the per-call request context (declared service) to the provider', async () => {
    vi.mocked(global.fetch).mockResolvedValue(streamResponse('x,y\n1,2'));
    const provider = vi.fn(() => undefined);
    configureDatasetRequests(provider);
    await fetchDataset(URL_OK, 'text/csv', 'L', undefined, { service: { '@id': 'svc-1' } });
    expect(provider).toHaveBeenCalledWith(URL_OK, { service: { '@id': 'svc-1' } });
  });

  it('returns a user-facing message and logs a dev hint on 401', async () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
    vi.mocked(global.fetch).mockResolvedValue(
      streamResponse('', { ok: false, status: 401, statusText: 'Unauthorized' }),
    );
    const res = await fetchDataset(URL_OK, 'text/csv', 'L');
    expect(res.status).toBe('error');
    expect(res.authRequired).toBe(true);
    // User sees a friendly message; the dev API hint stays out of the UI.
    expect(res.error).toMatch(/sign in/i);
    expect(res.error).not.toMatch(/configureDatasetRequests/);
    expect(debug).toHaveBeenCalledWith(expect.stringContaining('configureDatasetRequests'));
    debug.mockRestore();
  });

  it('redacts the URL in the 401 console hint', async () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {});
    vi.mocked(global.fetch).mockResolvedValue(
      streamResponse('', { ok: false, status: 401, statusText: 'Unauthorized' }),
    );
    await fetchDataset(`${URL_OK}?sig=SECRET`, 'text/csv', 'L');
    expect(JSON.stringify(debug.mock.calls)).not.toContain('SECRET');
    debug.mockRestore();
  });
});

// --- Authenticated download ------------------------------------------------
/** Minimal Response stub exposing .blob() (fetchDatasetBlob doesn't stream). */
function blobResponse(
  body: string,
  { ok = true, status = 200, statusText = 'OK' } = {},
): Response {
  return {
    ok,
    status,
    statusText,
    blob: async () => new Blob([body], { type: 'text/csv' }),
  } as unknown as Response;
}

describe('fetchDatasetBlob — authenticated download', () => {
  it('returns the file as a Blob, carrying the provider auth context', async () => {
    configureDatasetRequests(() => ({ headers: { Authorization: 'Bearer TKN' } }));
    vi.mocked(global.fetch).mockResolvedValue(blobResponse('x,y\n1,2'));

    const blob = await fetchDatasetBlob(URL_OK);

    expect(blob).toBeInstanceOf(Blob);
    expect(global.fetch).toHaveBeenCalledWith(
      URL_OK,
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer TKN' }) }),
    );
    configureDatasetRequests(undefined);
  });

  it('throws an auth-required error on 401 (so the caller can sign in)', async () => {
    vi.mocked(global.fetch).mockResolvedValue(blobResponse('Unauthorized', { ok: false, status: 401, statusText: 'Unauthorized' }));
    await expect(fetchDatasetBlob(URL_OK)).rejects.toMatchObject({ authRequired: true });
  });

  it('throws a classified friendly error, not the raw HTTP line', async () => {
    vi.mocked(global.fetch).mockResolvedValue(blobResponse('x', { ok: false, status: 404, statusText: 'Not Found' }));
    const err = await fetchDatasetBlob(URL_OK).catch((e) => e);
    expect(err).toMatchObject({ name: 'DatasetFetchError', reason: 'not-found', status: 404 });
    expect(err.message).not.toMatch(/HTTP|404/);
  });

  it('rejects a declared Content-Length above the download cap', async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true, status: 200, statusText: 'OK',
      headers: new Headers({ 'content-length': String(MAX_DOWNLOAD_SIZE + 1) }),
      blob: async () => new Blob(['x']),
    } as unknown as Response);
    await expect(fetchDatasetBlob(URL_OK)).rejects.toMatchObject({ reason: 'too-large', message: 'This file is too large to download here.' });
  });

  it('cancels the stream once the cap is exceeded', async () => {
    const cancel = vi.fn();
    const chunk = new Uint8Array(MAX_DOWNLOAD_SIZE / 2 + 1);
    const reads = [{ done: false, value: chunk }, { done: false, value: chunk }];
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true, status: 200, statusText: 'OK',
      headers: new Headers(),
      body: { getReader: () => ({ read: async () => reads.shift(), cancel }) },
    } as unknown as Response);
    await expect(fetchDatasetBlob(URL_OK)).rejects.toMatchObject({ reason: 'too-large', message: 'This file is too large to download here.' });
    expect(cancel).toHaveBeenCalled();
  });

  it('buffers a streamed body into a typed Blob', async () => {
    const reads: Array<{ done: boolean; value?: Uint8Array }> = [{ done: false, value: new Uint8Array([1, 2]) }, { done: true }];
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true, status: 200, statusText: 'OK',
      headers: new Headers({ 'content-type': 'application/x-test' }),
      body: { getReader: () => ({ read: async () => reads.shift(), cancel: vi.fn() }) },
    } as unknown as Response);
    const blob = await fetchDatasetBlob(URL_OK);
    expect(blob.size).toBe(2);
    expect(blob.type).toBe('application/x-test');
  });

  it('rejects a non-http(s) URL before fetching', async () => {
    await expect(fetchDatasetBlob('ftp://x/y.csv')).rejects.toMatchObject({ reason: 'invalid-url' });
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
