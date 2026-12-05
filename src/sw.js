/**
 * Palanké — service worker : fonctionnement hors-ligne (sans réseau sur le bateau).
 *
 * Stratégie « réseau d'abord » : chaque fichier est demandé au serveur et la copie en cache est
 * mise à jour ; sans réseau, ou si le réseau ne répond pas à temps (réseau faible en mer), la copie
 * en cache est servie.
 *
 * __VERSION__ est remplacé par le SHA du commit lors du déploiement (voir .github/workflows/deploy.yml) :
 * chaque déploiement crée un nouveau cache et supprime les anciens.
 *
 * La production (/palanke/) et la version de test (/palanke/dev/) partagent le même site, donc les mêmes
 * caches : le nom du cache contient le dossier de l'appli, et chacune ne supprime que ses propres caches.
 */
const CACHE_PREFIX = `palanke ${self.registration.scope} `;
const CACHE_NAME = CACHE_PREFIX + '__VERSION__';

/** Délai au-delà duquel la copie en cache est servie si le réseau ne répond pas (ms). */
const NETWORK_TIMEOUT = 4000;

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

/**
 * Cache à supprimer à l'activation : version précédente de cette appli, ou ancien nom (« palanke-<sha> »,
 * sans le dossier) des versions qui ne distinguaient pas production et version de test.
 * @param {string} name
 */
const isObsoleteCache = (name) => (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME) || name.startsWith('palanke-');

// Activation : supprime les caches des versions précédentes de cette appli (pas ceux de l'autre version).
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter(isObsoleteCache).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

/** Promesse résolue après `milliseconds`. */
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/**
 * Demande un fichier au serveur et met à jour sa copie en cache (seulement si la réponse est bonne :
 * une page d'erreur ne doit pas remplacer le fichier gardé pour le hors-ligne).
 * @param {Request} request
 * @returns {Promise<Response>}
 */
async function fetchAndCache(request) {
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  }
  return response;
}

/**
 * Réponse à une requête : celle du réseau ; la copie en cache si le réseau échoue, ou s'il ne répond pas
 * dans le délai NETWORK_TIMEOUT (le réseau continue alors de mettre le cache à jour).
 * @param {Promise<Response>} fromNetwork
 * @param {Request} request
 */
async function respond(fromNetwork, request) {
  const cachedIfSlow = wait(NETWORK_TIMEOUT)
    .then(() => caches.match(request))
    .then((cached) => cached || fromNetwork);
  try {
    return await Promise.race([fromNetwork, cachedIfSlow]);
  } catch {
    return (await caches.match(request)) || Response.error();
  }
}

// Requêtes de l'appli (même site) : réseau d'abord, cache en secours.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const fromNetwork = fetchAndCache(request);
  event.waitUntil(fromNetwork.catch(() => {})); // laisse finir la mise à jour du cache
  event.respondWith(respond(fromNetwork, request));
});
