// Partage d'une sortie : contenu du fichier et ajout aux données d'un autre appareil (backup.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const context = { Math, Date, Object, JSON, String, Array, Set, Map };
vm.createContext(context);
for (const file of ['utils.js', 'backup.js']) vm.runInContext(readFileSync(new URL(`../../src/js/${file}`, import.meta.url), 'utf8'), context);
vm.runInContext('globalThis.api = { buildSharedOuting, mergeSharedOuting }', context);
const { buildSharedOuting, mergeSharedOuting } = context.api;
/** Recopie un résultat du contexte isolé pour pouvoir le comparer avec deepEqual. */
const plain = (value) => JSON.parse(JSON.stringify(value));

const diver = (id, nom, prenom, extra = {}) => ({ id, nom, prenom, niv: 'N2', tel: '0600000000', ...extra });
const outing = {
  id: 's1', date: '2026-12-05', site: 'Épave', n: 1, dp: 'dp', parts: { dp: 'PE', a: 'PE', b: 'PE' },
  pals: [{ id: 'p1', t: 'PE', g: 'a', m: ['b'], pp: 20, dp: 45, gaz: 21 }],
};
const home = [diver('dp', 'Petit', 'Julie'), diver('a', 'André', 'Camille'), diver('b', 'Blanc', 'Romain'), diver('x', 'Autre', 'Pas', {})];

test('fichier de partage : la sortie et seulement les plongeurs concernés, sans téléphone', () => {
  const shared = plain(buildSharedOuting(outing, home, 'Club'));
  assert.equal(shared.palanke, 'sortie');
  assert.deepEqual(shared.sortie, outing);
  assert.deepEqual(shared.divers.map((d) => d.id).sort(), ['a', 'b', 'dp'], 'DP et participants seulement');
  assert.ok(shared.divers.every((d) => !('tel' in d)), 'pas de numéro de téléphone');
});

test('import sur un autre appareil : plongeurs reconnus par leur nom, inconnus ajoutés, identifiants convertis', () => {
  const shared = plain(buildSharedOuting(outing, home, 'Club'));
  // L'autre appareil connaît Julie Petit (autre identifiant, nom sans accent ni casse identiques) et a déjà un identifiant « a ».
  const other = { divers: [diver('j9', 'PETIT', 'julie'), diver('a', 'Zed', 'Quelquun')], sorties: [] };
  const { outing: imported, newDivers, existingOuting } = plain(mergeSharedOuting(other, shared));
  assert.equal(existingOuting, null);
  assert.deepEqual(newDivers.map((d) => d.nom).sort(), ['André', 'Blanc'], 'Julie Petit reconnue');
  const camille = newDivers.find((d) => d.nom === 'André');
  assert.notEqual(camille.id, 'a', "l'identifiant « a » est déjà pris ici");
  assert.equal(imported.dp, 'j9', 'DP : fiche locale');
  assert.equal(imported.pals[0].g, camille.id, 'palanquée : identifiants convertis');
  assert.deepEqual(Object.keys(imported.parts).sort(), [camille.id, 'b', 'j9'].sort());
  assert.deepEqual(other.divers.length, 2, 'données locales non modifiées');
});

test('import de la même sortie sur le même appareil : rien à ajouter, sortie existante signalée', () => {
  const shared = plain(buildSharedOuting(outing, home, 'Club'));
  const { outing: imported, newDivers, existingOuting } = plain(mergeSharedOuting({ divers: home, sorties: [outing] }, shared));
  assert.deepEqual(newDivers, []);
  assert.equal(existingOuting.id, 's1', 'à remplacer');
  assert.deepEqual(imported, outing);
});
