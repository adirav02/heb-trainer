import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'

const directory = new URL('../dist/', import.meta.url)
const files = (await readdir(directory, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => {
    const parent = entry.parentPath.endsWith('/') ? entry.parentPath : entry.parentPath + '/'
    return (parent + entry.name).slice(decodeURIComponent(directory.pathname).length)
  })
  .sort()
const hash = createHash('sha256').update(await readFile(new URL(import.meta.url)))
for (const file of files) hash.update(file).update(await readFile(new URL(file, directory)))
const version = hash.digest('hex').slice(0, 16)

await writeFile(
  new URL('sw.js', directory),
  `
const scope = self.registration.scope;
const prefix = 'mila-tova:' + scope + ':';
const cacheName = prefix + ${JSON.stringify(version)};
const files = ${JSON.stringify(files)}.map(file => new URL(file, scope).href);
const home = new URL('index.html', scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(files.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(scope)) return;
  if (event.request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(event.request, { cache: 'reload' });
      } catch {
        const cache = await caches.open(cacheName);
        return await cache.match(home) ?? Response.error();
      }
    })());
    return;
  }
  const key = event.request.url;
  if (!files.includes(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(key) ?? fetch(event.request);
  })());
});
`,
)
