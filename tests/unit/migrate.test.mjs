// Conversion des données enregistrées par les anciennes versions (data.js : migrateDiver, migrateOuting).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function boot(data, path = '/palanke/') {
  const store = { palq: JSON.stringify(data) }, cls = [];
  const ctx = { Math, Date, Object, JSON, String, Array, Set, location: { pathname: path },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    document: { documentElement: { classList: { add: c => cls.push(c) } } } };
  vm.createContext(ctx);
  for (const f of ['utils.js', 'rules.js', 'data.js', 'state.js']) vm.runInContext(readFileSync(new URL(`../../src/js/${f}`, import.meta.url), 'utf8'), ctx);
  return { S: JSON.parse(vm.runInContext('JSON.stringify(state)', ctx)), cls };
}
const d = (id, o) => ({ id, nom: id, prenom: '', niv: 'N2', ...o });

test('anciens formats de plongeur convertis', () => {
  const { S } = boot({ divers: [
    d('e3', { niv: 'E3' }), d('ini', { niv: 'N3', apt: ['E1'] }), d('nxc', { nx: 'NXC' }),
    d('n1pnc', { niv: 'N1', nx: 'PNC' }), d('n1fnx', { niv: 'N1', nx: 'PN', fnx: true }), d('form', { form: 'Nitrox' }),
  ], sorties: [] });
  const x = id => S.divers.find(v => v.id == id);
  assert.equal(x('e3').niv, 'N4'); assert.equal(x('e3').enc, 'MF1');
  assert.equal(x('ini').enc, 'INI');
  assert.equal(x('nxc').nx, 'PNC');
  assert.equal(x('n1pnc').nx, 'PN', 'N1 PN-C → PN');
  assert.equal(x('n1fnx').fnx, false, 'N1 PN : pas de formation PN-C');
  assert.equal(x('form').fnx, true); assert.equal(x('form').form, '');
});

test('rôle Encadrant converti en exploration encadrée', () => {
  const { S } = boot({ divers: [d('a', {})], sorties: [{ id: 's', parts: { a: 'ENC' }, pals: [] }] });
  assert.equal(S.sorties[0].parts.a, 'PE');
});

test('version de test : données séparées de la production', () => {
  const prod = boot({ divers: [d('a', {})], sorties: [] }), dev = boot({ divers: [d('a', {})], sorties: [] }, '/palanke/dev/');
  assert.equal(prod.S.divers.length, 1); assert.equal(prod.cls.length, 0);
  assert.equal(dev.S.divers.length, 0, 'la version de test ne lit pas la clé de prod'); assert.deepEqual([...dev.cls], ['dev']);
});
