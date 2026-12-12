// Service worker: saves the app's files on the phone so it works offline.
// When you change any file, increase the version number below so phones
// download the new files.

const CACHE_NAME = 'vetspot-v4';

const FILES_TO_SAVE = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './scapula-model.js',
  './forelimb-model.js',
  './manifest.json',
  './data/thoracic-limb-notes.json',
  './lib/three/three.module.js',
  './lib/three/three.core.js',
  './lib/three/OrbitControls.js',
  './lib/three/loaders/GLTFLoader.js',
  './lib/three/utils/BufferGeometryUtils.js',
  './lib/three/utils/SkeletonUtils.js',
  './models/horse-scapula.glb',
  './models/horse-forelimb.glb',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// First visit: save all the files
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(FILES_TO_SAVE))
  );
  self.skipWaiting();
});

// New version: delete the old saved files
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names =>
      Promise.all(names.filter(name => name !== CACHE_NAME).map(name => caches.delete(name)))
    )
  );
  self.clients.claim();
});

// Every request: use the saved copy if there is one, otherwise go online
self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request).then(saved => saved || fetch(event.request))
  );
});
