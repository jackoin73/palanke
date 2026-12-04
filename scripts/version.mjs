/**
 * Numéro de version à afficher, calculé au déploiement (voir .github/workflows/deploy.yml).
 *
 * Usage : node scripts/version.mjs <prod|dev> <dossier du dépôt>
 *  - prod : version de package.json (ex. 1.0.0) ;
 *  - dev  : dernière version publiée (étiquette git vX.Y.Z) + nombre de commits de dev depuis
 *           (ex. 1.0.0+dev.3) ; sans changement depuis : 1.0.0 ; sans étiquette : version de package.json.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Numéro d'une version de test.
 * @param {{lastTag: string, commitsSinceTag: number, packageVersion: string}} info
 *   lastTag : dernière étiquette vX.Y.Z ('' s'il n'y en a pas) ; commitsSinceTag : commits de dev qui n'y sont pas.
 * @returns {string}
 */
export function devVersion({ lastTag, commitsSinceTag, packageVersion }) {
  if (!lastTag) return packageVersion;
  const released = lastTag.replace(/^v/, '');
  return commitsSinceTag ? `${released}+dev.${commitsSinceTag}` : released;
}

// Lancé en ligne de commande (pas importé par un test).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [environment, repository = '.'] = process.argv.slice(2);
  const git = (...args) => execFileSync('git', ['-C', repository, ...args], { encoding: 'utf8' }).trim();
  const packageVersion = JSON.parse(readFileSync(`${repository}/package.json`, 'utf8')).version;
  if (environment === 'prod') {
    console.log(packageVersion);
  } else {
    const lastTag = git('tag', '--list', 'v*', '--sort=-v:refname').split('\n')[0] || '';
    const commitsSinceTag = lastTag ? Number(git('rev-list', '--count', `${lastTag}..HEAD`)) : 0;
    console.log(devVersion({ lastTag, commitsSinceTag, packageVersion }));
  }
}
