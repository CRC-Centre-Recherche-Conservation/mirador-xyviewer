/**
 * Dataset failure classification: friendly messages for the UI, redacted detail for the console.
 */

import type { DatasetErrorReason } from '../types/dataset';
import { logFailure } from '../utils/userFacingError';

/** User-facing message per reason: short, no status code, no URL. */
export const DATASET_ERROR_MESSAGES: Record<DatasetErrorReason, string> = {
  'not-found': 'This data file could not be found. It may have been moved or deleted.',
  server: 'The data server is not responding right now. Try again later.',
  network: 'The data file could not be reached. Check your connection, or try again later.',
  timeout: 'The data server took too long to respond. Try again later.',
  'rate-limited': 'The data server is receiving too many requests. Wait a moment, then try again.',
  'unsupported-format': 'This data file is in a format that cannot be displayed here.',
  'too-large': 'This file is too large to display here.',
  'invalid-url': 'This data file has an invalid address.',
  unknown: 'The data file could not be loaded. Try again later.',
};

/** Reasons where a retry cannot help. */
const PERMANENT: ReadonlySet<DatasetErrorReason> = new Set([
  'not-found',
  'unsupported-format',
  'too-large',
  'invalid-url',
]);

/** Whether a Retry button is worth showing (an unclassified failure may be transient). */
export function isRetryable(reason: DatasetErrorReason | undefined): boolean {
  return !reason || !PERMANENT.has(reason);
}

/** Map an HTTP status to a reason. */
export function reasonFromStatus(status: number): DatasetErrorReason {
  if (status === 404 || status === 410) return 'not-found';
  if (status === 429) return 'rate-limited';
  if (status === 408 || status === 504) return 'timeout';
  if (status >= 500) return 'server';
  return 'unknown';
}

/** A classified failure; `message` is technical (console only), never shown to the user. */
export class DatasetFetchError extends Error {
  constructor(
    readonly reason: DatasetErrorReason,
    message: string,
    readonly status?: number,
    readonly statusText?: string
  ) {
    super(message);
    this.name = 'DatasetFetchError';
  }
}

/** Classify any thrown value. */
export function classifyError(error: unknown): DatasetErrorReason {
  if (error instanceof DatasetFetchError) return error.reason;
  if (error instanceof Error) {
    if (error.name === 'TimeoutError') return 'timeout';
    // fetch() rejects with a TypeError for offline, DNS and CORS failures.
    if (error instanceof TypeError) return 'network';
  }
  return 'unknown';
}

/** User-facing message for a failed download (a cause of its own: the file is not displayed). */
export function downloadFailureMessage(error: unknown): string {
  if ((error as { authRequired?: boolean } | undefined)?.authRequired) return 'You do not have access to this file.';
  const reason = classifyError(error);
  if (reason === 'too-large') return 'This file is too large to download here.';
  if (reason === 'unknown') return 'This file could not be downloaded.';
  return DATASET_ERROR_MESSAGES[reason];
}

/** Log one dataset failure (see {@link logFailure}). */
export function logDatasetFailure(url: string, reason: DatasetErrorReason, error: unknown): void {
  logFailure('dataset failed to load', {
    reason,
    status: error instanceof DatasetFetchError ? error.status : undefined,
    statusText: error instanceof DatasetFetchError ? error.statusText : undefined,
    url,
    error,
  });
}
