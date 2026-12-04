// Vérifications légères sans dépendance : syntaxe JS, JSON valides, fichiers référencés présents.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
let ko = 0;
const fail = m => { console.error('✖ ' + m); ko++; };
for (const f of readdirSync('src/js')) {
  try { execFileSync(process.execPath, ['--check', `src/js/${f}`], { stdio: 'pipe' }); } catch (e) { fail(`${f} : ${e.stderr}`); }
}
for (const f of ['src/manifest.json', 'src/examples/plongeurs-exemple.json']) {
  try { JSON.parse(readFileSync(f, 'utf8')); } catch (e) { fail(`${f} : JSON invalide`); }
}
const html = readFileSync('src/index.html', 'utf8');
for (const [, ref] of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) if (!existsSync('src/' + ref)) fail(`index.html référence ${ref} absent`);
const sw = readFileSync('src/sw.js', 'utf8');
for (const [, ref] of sw.matchAll(/'([\w./-]+\.(?:html|json|svg|css|js|woff2))'/g)) if (!existsSync('src/' + ref)) fail(`sw.js met en cache ${ref} absent`);
if (ko) process.exit(1); else console.log('✔ lint OK');
