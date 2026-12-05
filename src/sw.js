/**
 * Palanké — service worker : fonctionnement hors-ligne (sans réseau ou avec un réseau très faible en mer).
 *
 * Stratégie « cache d'abord » : à l'installation, tous les fichiers de la version sont mis en cache ;
 * l'appli est ensuite toujours servie depuis ce cache, instantanément, avec ou sans réseau, et toujours
 * cohérente (tous les fichiers de la même version). Le navigateur vérifie à chaque ouverture si sw.js a
 * changé : la nouvelle version s'installe alors en arrière-plan, puis l'appli se recharge (voir js/app.js).
 *
 * __VERSION__ est remplacé par le SHA du commit lors du déploiement (voir .github/workflows/deploy.yml) :
 * chaque déploiement crée un nouveau cache et supprime les anciens.
 *
 * La production (/palanke/) et la version de test (/palanke/dev/) partagent le même site, donc les mêmes
 * caches : le nom du cache contient le dossier de l'appli, et chacune ne supprime que ses propres caches.
 */
const CACHE_PREFIX = `palanke ${self.registration.scope} `;
const CACHE_NAME = CACHE_PREFIX + '__VERSION__';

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
  'js/pdf-fonts.js',
  'js/pdf.js',
  'js/dialog.js',
  'js/rules.js',
  'js/planner.js',
  'js/data.js',
  'js/state.js',
  'js/views/divers.js',
  'js/views/outing.js',
  'js/views/groups.js',
  'js/views/sheet.js',
  'js/views/settings.js',
  'js/views/sites.js',
  'js/backup.js',
  'js/menu.js',
  'js/sheet-pdf.js',
  'js/drag-drop.js',
  'js/events.js',
  'js/app.js',
  'fonts/atkinson-hyperlegible-latin-400-normal.woff2',
  'fonts/atkinson-hyperlegible-latin-700-normal.woff2',
];

// Installation : met tous les fichiers en cache et active tout de suite la nouvelle version.
// `cache: 'reload'` : fichiers demandés au serveur, pas au cache HTTP du navigateur (qui pourrait encore
// contenir ceux de la version précédente et mélanger les versions).
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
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

/**
 * Demande un fichier au serveur et le garde en cache (seulement si la réponse est bonne :
 * une page d'erreur ne doit pas être gardée pour le hors-ligne).
 * @param {Request} request
 * @param {Cache} cache
 * @returns {Promise<Response>}
 */
async function fetchAndCache(request, cache) {
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

// Requêtes de l'appli (même site) : copie en cache d'abord, réseau pour un fichier qui n'y est pas.
// Ouverture de la page : les paramètres de l'adresse sont ignorés (lien partagé par une messagerie,
// qui ajoute souvent « ?… ») pour qu'elle s'ouvre aussi hors-ligne.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const options = { ignoreSearch: request.mode === 'navigate' };
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => (await cache.match(request, options)) || fetchAndCache(request, cache)),
  );
});
