/**
 * Demo-only service worker: locks a few resources (IIIF Auth 1.0) and plays a Content Search 1.0
 * service over real, public ManuSpectrum data. The sign-in pages are static (`demo-auth/`), since
 * a forced reload can make a browser load pages without the worker.
 * Locked resources answer 401 until the simulated sign-in;
 * then the real file is fetched. Simulated tokens never leave the browser.
 */
const CONFIG = JSON.parse(new URL(self.location.href).searchParams.get('config'));
const SCOPE = new URL(self.registration.scope);
// Written by the sign-in pages (demo-auth/session.js).
const SESSIONS = `demo-auth:${SCOPE.pathname}demo-auth/`;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('message', (event) => {
  if (event.origin !== SCOPE.origin) return;
  if (event.data === 'claim') event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname)) {
    const path = url.pathname.slice(SCOPE.pathname.length);
    if (path === 'demo-search') event.respondWith(search(url));
  } else if (url.origin === CONFIG.dataOrigin && /^\/(iiif\/data|iiifserver)\//.test(url.pathname)) {
    event.respondWith(data(request, url));
  }
});

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const getJson = async (url) => {
  const response = await fetch(url, { credentials: 'omit' });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
};
const list = (value) => (Array.isArray(value) ? value : value == null ? [] : [value]);

/* ---------------------------- simulated sign-in ---------------------------- */

const sessionKey = (svc) => new URL(`demo-auth/session/${svc}`, SCOPE).href;

async function hasSession(svc) {
  const stored = await (await caches.open(SESSIONS)).match(sessionKey(svc));
  return !!stored && Number(await stored.text()) > Date.now();
}

function validToken(svc, request) {
  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer /, '');
  const dot = token.lastIndexOf('.');
  return dot > 0 && token.slice(0, dot) === `demo-token-${svc}` && Number(token.slice(dot + 1)) > Date.now();
}

const authService = (svc) => ({
  '@context': 'http://iiif.io/api/auth/1/context.json',
  '@id': new URL(`demo-auth/${svc}/login.html`, SCOPE).href,
  profile: 'http://iiif.io/api/auth/1/login',
  label: `${CONFIG.services[svc]} (simulated)`,
  service: [{ '@id': new URL(`demo-auth/${svc}/token.html`, SCOPE).href, profile: 'http://iiif.io/api/auth/1/token' }],
});

/* ----------------------------- locked resources ---------------------------- */

let locks;

/** Data file UUID and image service id -> service, read from the real annotations. */
async function buildLocks() {
  const files = new Map();
  const images = new Map();
  const page = await getJson(CONFIG.page);
  for (const annotation of list(page.resources)) {
    const uuid = Object.keys(CONFIG.annotations).find((u) => String(annotation['@id']).includes(u));
    if (!uuid) continue;
    const svc = CONFIG.annotations[uuid];
    for (const body of list(annotation.resource)) {
      const file = /\/iiif\/data\/([^/]+)\//.exec(body['@id'] ?? '');
      if (file) files.set(file[1], svc);
      if (body['@type'] !== 'sc:Manifest') continue;
      const manifest = await getJson(body['@id']);
      for (const sequence of list(manifest.sequences)) {
        for (const canvas of list(sequence.canvases)) {
          for (const image of list(canvas.images)) {
            for (const service of list(image.resource?.service)) images.set(service['@id'], svc);
          }
        }
      }
    }
  }
  return { files, images };
}

async function lockOf(url) {
  locks ??= buildLocks();
  let found;
  try {
    found = await locks;
  } catch {
    locks = undefined; // ManuSpectrum did not answer: leave the resource public, try again later
    return undefined;
  }
  const file = /^\/iiif\/data\/([^/]+)\//.exec(url.pathname);
  if (file) return found.files.get(file[1]);
  const image = /^\/iiifserver\/iiif\/\d+\/[^/]+/.exec(url.pathname);
  return image ? found.images.get(url.origin + image[0]) : undefined;
}

async function data(request, url) {
  const svc = await lockOf(url);
  if (!svc) return fetch(request);
  const isImage = url.pathname.startsWith('/iiifserver/');
  // Images: token or session (image elements send no token). Data files: token only.
  const allowed = validToken(svc, request) || (isImage && (await hasSession(svc)));
  // The simulated token is dropped here: only the plain URL goes out.
  const real = () => fetch(url.href, { credentials: 'omit', mode: request.mode === 'no-cors' ? 'no-cors' : 'cors' });
  if (allowed) return real();
  if (isImage && url.pathname.endsWith('/info.json')) {
    const info = await getJson(url.href);
    return json({ ...info, service: [...list(info.service), authService(svc)] }, 401);
  }
  return new Response('Simulated: sign in to read this resource.', { status: 401 });
}

/* ------------------------------ content search ----------------------------- */

let searchIndex;

/** English and French labels of every annotation, with a target box large enough to click. */
async function buildSearchIndex() {
  const layer = await getJson(CONFIG.layer);
  const pages = await Promise.all(
    list(layer.otherContent).map((p) => getJson(typeof p === 'string' ? p : p['@id']).catch(() => ({}))),
  );
  return pages.flatMap((page) =>
    list(page.resources).flatMap((annotation) => {
      const { on } = annotation;
      const selector = on?.selector?.default ?? on?.selector;
      const box = /xywh=(\d+),(\d+),(\d+),(\d+)/.exec(selector?.value ?? '');
      if (!on?.full || !box) return [];
      const [x, y, w, h] = box.slice(1).map(Number);
      const labels = list(annotation.label).map((l) => (typeof l === 'string' ? l : l['@value'])).filter(Boolean);
      const target = `${on.full}#xywh=${x},${y},${Math.max(w, 60)},${Math.max(h, 60)}`;
      return [{ id: annotation['@id'], labels, on: target }];
    }),
  );
}

async function search(url) {
  const q = (url.searchParams.get('q') ?? '').trim();
  searchIndex ??= buildSearchIndex();
  let index;
  try {
    index = await searchIndex;
  } catch {
    searchIndex = undefined;
    return new Response('Search is unavailable.', { status: 502 });
  }
  const matches = q
    ? index.flatMap((entry) => {
        const label = entry.labels.find((l) => l.toLowerCase().includes(q.toLowerCase()));
        return label ? [{ ...entry, label }] : [];
      })
    : [];
  return json({
    '@context': ['http://iiif.io/api/presentation/2/context.json', 'http://iiif.io/api/search/1/context.json'],
    '@id': url.href,
    '@type': 'sc:AnnotationList',
    within: { '@type': 'sc:Layer', total: matches.length },
    resources: matches.map((m) => ({
      '@id': m.id,
      '@type': 'oa:Annotation',
      motivation: 'oa:highlighting',
      resource: { '@type': 'cnt:ContentAsText', label: m.label, chars: m.label },
      on: m.on,
    })),
    hits: matches.map((m) => {
      const i = m.label.toLowerCase().indexOf(q.toLowerCase());
      const end = i + q.length;
      return { '@type': 'search:Hit', annotations: [m.id], before: m.label.slice(0, i), match: m.label.slice(i, end), after: m.label.slice(end) };
    }),
  });
}
