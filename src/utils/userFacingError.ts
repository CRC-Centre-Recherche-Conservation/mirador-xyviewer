/**
 * Shared console reporting for failures whose UI text is friendly: technical detail goes
 * here, never into the rendered message.
 */

/** Origin + path only: query and fragment may carry signed tokens. */
export function redactUrl(url: string): string {
  try {
    const u = new URL(url);
    return `${u.origin}${u.pathname}`;
  } catch {
    return '[invalid url]';
  }
}

export interface FailureDetails {
  reason?: string;
  status?: number;
  statusText?: string;
  url?: string;
  /** The caught value: only its name and message are logged. */
  error?: unknown;
}

/** One `console.warn` per failure; separate args, URL redacted, no headers, tokens or bodies. */
export function logFailure(context: string, details: FailureDetails = {}): void {
  const err = details.error instanceof Error ? details.error : undefined;
  const carried = err as { status?: unknown } | undefined;
  console.warn(`[XYViewer] ${context}`, {
    reason: details.reason,
    status: details.status ?? (typeof carried?.status === 'number' ? carried.status : undefined),
    statusText: details.statusText,
    error: err?.name,
    message: err?.message,
    url: details.url === undefined ? undefined : redactUrl(details.url),
  });
}
