// Numéro des versions de test (scripts/version.mjs), affiché dans l'encart « VERSION DE TEST ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { devVersion } from '../../scripts/version.mjs';

test('version de test : dernière version publiée + nombre de changements depuis', () => {
  assert.equal(devVersion({ lastTag: 'v1.0.0', commitsSinceTag: 3, packageVersion: '1.0.0' }), '1.0.0+dev.3');
  assert.equal(devVersion({ lastTag: 'v1.0.0', commitsSinceTag: 0, packageVersion: '1.0.0' }), '1.0.0', 'rien depuis la release');
  assert.equal(devVersion({ lastTag: '', commitsSinceTag: 0, packageVersion: '0.2.0' }), '0.2.0', 'aucune release étiquetée');
});

test('le script en ligne de commande donne une version pour la prod et pour dev', () => {
  const run = (environment) => execFileSync(process.execPath, ['scripts/version.mjs', environment, '.'], { encoding: 'utf8' }).trim();
  assert.match(run('prod'), /^\d+\.\d+\.\d+$/);
  assert.match(run('dev'), /^\d+\.\d+\.\d+(\+dev\.\d+)?$/);
});
