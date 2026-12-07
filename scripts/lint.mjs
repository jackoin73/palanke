/**
 * Vérifications légères, sans dépendance (lancées par `npm run check` et la CI) :
 *  1. syntaxe de tous les fichiers JavaScript de src/js (sous-dossiers compris) ;
 *  2. validité des fichiers JSON livrés ;
 *  3. présence des fichiers référencés par index.html et mis en cache par sw.js ;
 *  4. HTML construit uniquement avec le gabarit html`…` (voir « Construire le HTML » dans docs/ARCHITECTURE.md) ;
 *  5. chaque fichier de src/js commence par « // @ts-check » (types vérifiés, voir docs/ARCHITECTURE.md).
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

let errorCount = 0;

/** Affiche une erreur et la compte. */
function fail(message) {
  console.error('✖ ' + message);
  errorCount++;
}

// 1. Syntaxe JavaScript (node --check).
const scripts = readdirSync('src/js', { recursive: true }).filter((path) => path.endsWith('.js'));
for (const path of scripts) {
  try {
    execFileSync(process.execPath, ['--check', `src/js/${path}`], { stdio: 'pipe' });
  } catch (error) {
    fail(`${path} : ${error.stderr}`);
  }
}

// 2. JSON valides.
for (const path of ['src/manifest.json', 'src/examples/plongeurs-exemple.json']) {
  try {
    JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    fail(`${path} : JSON invalide`);
  }
}

// 3. Fichiers référencés (src="…" / href="…" locaux) présents.
const html = readFileSync('src/index.html', 'utf8');
for (const [, path] of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) {
  if (!existsSync('src/' + path)) fail(`index.html référence ${path} absent`);
}

// … et fichiers mis en cache par le service worker présents, et tous les scripts mis en cache.
const serviceWorker = readFileSync('src/sw.js', 'utf8');
const cached = [...serviceWorker.matchAll(/'([\w./-]+\.(?:html|json|svg|png|css|js|woff2))'/g)].map(([, path]) => path);
for (const path of cached) {
  if (!existsSync('src/' + path)) fail(`sw.js met en cache ${path} absent`);
}
for (const path of scripts) {
  if (!cached.includes(`js/${path}`)) fail(`sw.js ne met pas en cache js/${path}`);
}

// 4. HTML construit avec html`…`, qui échappe les valeurs : aucune chaîne HTML ordinaire (une valeur oubliée
//    y serait insérée sans être échappée), pas d'escapeHtml hors de utils.js, HTML inséré seulement par setHtml.
const htmlRules = [
  [/(?<!html)[`'"]\s*<[a-zA-Z/]/, 'chaîne HTML ordinaire : écrire html`…`'],
  [/\bescapeHtml\(/, 'escapeHtml : inutile avec html`…`, qui échappe déjà'],
  [/\b(?:innerHTML|outerHTML|insertAdjacentHTML)\b|\bdocument\.write\b/, 'HTML inséré directement : passer par setHtml(élément, html`…`)'],
];
for (const path of scripts) {
  const lines = readFileSync(`src/js/${path}`, 'utf8').split('\n');
  lines.forEach((line, index) => {
    if (/^\s*(\*|\/\/|\/\*)/.test(line)) return; // commentaire
    for (const [pattern, message] of htmlRules) {
      const allowed = path === 'utils.js' && !message.startsWith('chaîne'); // escapeHtml et setHtml y sont définis
      if (pattern.test(line) && !allowed) fail(`${path}:${index + 1} : ${message}`);
    }
  });
}

// 5. Types vérifiés partout : chaque script commence par « // @ts-check » (npm run typecheck).
for (const path of scripts) {
  if (!readFileSync(`src/js/${path}`, 'utf8').startsWith('// @ts-check')) fail(`${path} : doit commencer par « // @ts-check »`);
}

if (errorCount) process.exit(1);
console.log('✔ lint OK');
