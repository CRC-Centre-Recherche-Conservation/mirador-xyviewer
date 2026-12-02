/**
 * Shared console reporting for failures whose UI text is friendly: technical detail goes
 * here, never into the rendered message.
 */

const MAX_LOGGED_URL = 200;

/** Origin + path only (query, fragment and userinfo may carry secrets); other schemes are fully redacted; capped. */
export function redactUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return `${u.protocol}[redacted]`;
    const out = `${u.origin}${u.pathname}`;
    return out.length > MAX_LOGGED_URL ? `${out.slice(0, MAX_LOGGED_URL)}…` : out;
  } catch {
    return '[invalid url]';
  }
}

/** Error message with any http(s) URL in it redacted. */
export function redactMessage(error: unknown): string | undefined {
  return error instanceof Error ? error.message.replace(/https?:\/\/[^\s"'<>]+/gi, (m) => redactUrl(m)) : undefined;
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
    message: redactMessage(err),
    url: details.url === undefined ? undefined : redactUrl(details.url),
  });
}
