/**
 * Sign-in in the demo. NOT part of the published plugin.
 *
 * A few resources that are public in reality are locked by a service worker
 * (`public/demo-sw.js`); the sign-in pages are static (`public/demo-auth/`). It works the same on the dev
 * server and on GitHub Pages. No real credential is asked or sent.
 *
 * Spectra use a bearer token (the plugin's "Sign in"), images use Mirador's own login.
 */
import { wireMiradorAnnotationAuth, wireMiradorDatasetAuth, wireMiradorImageAuthReload } from '../src/mirador-auth';
import { DATA_ORIGIN, SIMULATION } from './demo-config';

const CONTROL_TIMEOUT_MS = 4000;

/** URL inside the demo's own path (GitHub Pages serves it from a sub-path). */
const demoUrl = (path: string): string => new URL(`${import.meta.env.BASE_URL}${path}`, window.location.origin).href;

/** Content Search endpoint played by the service worker. */
export const SEARCH_SERVICE = demoUrl('demo-search');

/** Start the service worker; false when it cannot run (everything is then simply public). */
export async function startSimulation(): Promise<boolean> {
  const container = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  if (!container) return false;
  try {
    const config = encodeURIComponent(JSON.stringify(SIMULATION));
    await container.register(`${demoUrl('demo-sw.js')}?config=${config}`, { scope: demoUrl('') });
    const { active } = await container.ready;
    if (container.controller) return true;
    // First visit or forced reload: ask the worker to take this page over.
    return await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), CONTROL_TIMEOUT_MS);
      container.addEventListener('controllerchange', () => {
        clearTimeout(timer);
        resolve(true);
      }, { once: true });
      active?.postMessage('claim');
    });
  } catch (err) {
    console.warn('[demo] sign-in simulation is unavailable', err);
    return false;
  }
}

/**
 * IIIF Auth 1.0 login service (with its token service), as static pages.
 * No query string in the ids: Mirador appends `?origin=` as is.
 */
const simulatedService = (svc: string): Record<string, unknown> => ({
  '@context': 'http://iiif.io/api/auth/1/context.json',
  '@id': demoUrl(`demo-auth/${svc}/login.html`),
  profile: 'http://iiif.io/api/auth/1/login',
  label: `${SIMULATION.services[svc]} (simulated)`,
  service: [{ '@id': demoUrl(`demo-auth/${svc}/token.html`), profile: 'http://iiif.io/api/auth/1/token' }],
});

/** Mirador postprocessor: locked spectra declare their simulated service. Before `annotationPostprocessor`. */
export function declareSimulatedServices(_url: string, action: Record<string, unknown>): void {
  const page = action.annotationJson as { items?: unknown; resources?: unknown } | undefined;
  const entries = [page?.items ?? page?.resources ?? []].flat() as Record<string, unknown>[];
  for (const entry of entries) {
    const id = String(entry?.['@id'] ?? entry?.id ?? '');
    const uuid = Object.keys(SIMULATION.annotations).find((u) => id.includes(u));
    if (!uuid) continue;
    for (const body of [entry.body ?? entry.resource ?? []].flat() as Record<string, unknown>[]) {
      if (String(body?.['@type'] ?? body?.type).endsWith('Dataset')) {
        body.service = simulatedService(SIMULATION.annotations[uuid]);
      }
    }
  }
}

/** Wire IIIF Auth. Call once after `Mirador.viewer`. */
export function setupDemoAuth(store: {
  getState(): unknown;
  dispatch(action: unknown): unknown;
  subscribe(listener: () => void): () => void;
}): void {
  const { origin } = window.location;
  // The dev server runs on a loopback origin, refused by default.
  const blocklist = { allow: ['loopback', 'localhost'] };
  // The spectra are on ManuSpectrum, their simulated login here: both origins are trusted.
  wireMiradorDatasetAuth(store, { trustedOrigins: [origin, DATA_ORIGIN], blocklist });
  // Only this origin: ManuSpectrum's own login is not offered next to the simulated one.
  wireMiradorAnnotationAuth(store, { trustedOrigins: [origin], blocklist });
  // Reload the image once Mirador's own login lands.
  wireMiradorImageAuthReload(store);
}
