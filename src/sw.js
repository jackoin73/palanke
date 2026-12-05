/**
 * Palanké — service worker : fonctionnement hors-ligne (sans réseau sur le bateau).
 *
 * Stratégie « réseau d'abord » : chaque fichier est demandé au serveur et la copie en cache est
 * mise à jour ; sans réseau, la copie en cache est servie.
 *
 * __VERSION__ est remplacé par le SHA du commit lors du déploiement (voir .github/workflows/deploy.yml) :
 * chaque déploiement crée un nouveau cache et supprime les anciens.
 */
const CACHE_NAME = 'palanke-__VERSION__';

/** Fichiers mis en cache à l'installation (le lint vérifie qu'ils existent tous). */
const FILES = [
  './',
  'index.html',
  'manifest.json',
  'icon.svg',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'css/app.css',
  'js/version.js',
  'js/utils.js',
  'js/dialog.js',
  'js/rules.js',
  'js/planner.js',
  'js/data.js',
  'js/state.js',
  'js/views/divers.js',
  'js/views/outing.js',
  'js/views/groups.js',
  'js/views/sheet.js',
  'js/backup.js',
  'js/drag-drop.js',
  'js/events.js',
  'js/app.js',
  'fonts/atkinson-hyperlegible-latin-400-normal.woff2',
  'fonts/atkinson-hyperlegible-latin-700-normal.woff2',
];

// Installation : met tous les fichiers en cache et active tout de suite la nouvelle version.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

// Activation : supprime les caches des versions précédentes.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

// Requêtes : réseau d'abord, cache en secours.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request)),
  );
});
