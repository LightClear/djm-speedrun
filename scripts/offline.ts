import type { Plugin } from 'vite';

export function offline(): Plugin {
  return {
    name: 'defense-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      // Vite copies files from public/ separately from the hashed JS and CSS.
      const files = ['mark.svg', ...Object.keys(bundle)];
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `
const scope = self.registration.scope;
const prefix = 'djm-defense:' + scope + ':';
const release = prefix + '${crypto.randomUUID()}';
const files = ${JSON.stringify(files)}.map(file => new URL(file, scope).href);
const index = new URL('index.html', scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(release);
    await cache.addAll(files.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== release);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  url.search = url.hash = '';
  const page = url.href === scope || url.href === index;
  if (!page && !files.includes(url.href)) return;

  event.respondWith((async () => {
    // Fetch the current HTML online. Its versioned assets are safe to serve from cache.
    const cache = await caches.open(release);
    const cached = await cache.match(page ? index : url.href);
    if (!cached) return fetch(request);
    if (!page) return cached;
    const fresh = await fetch(request, { cache: 'no-cache' }).catch(() => null);
    return fresh?.ok ? fresh : cached;
  })());
});
`,
      });
    },
  };
}
