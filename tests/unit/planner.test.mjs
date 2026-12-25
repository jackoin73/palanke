// Génération automatique : uniquement des palanquées conformes, et « Compléter » qui garde les palanquées existantes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, P } from './load.mjs';

const divers = [
  P('Mf2', 'N4', { enc: 'MF2' }), P('Mf1', 'N4', { enc: 'MF1' }), P('Ini', 'N3', { enc: 'INI' }),
  P('Gp', 'N4'), P('Gp2', 'N4'), P('N3a', 'N3'), P('N3b', 'N3'), P('N3c', 'N3'),
  P('N2a', 'N2'), P('N2b', 'N2'), P('N2c', 'N2'), P('N2d', 'N2'), P('N2jeune', 'N2', { dn: '2010-03-01' }),
  P('N1a', 'N1'), P('N1b', 'N1'), P('N1c', 'N1'), P('N1d', 'N1'), P('N1e', 'N1'), P('N1f', 'N1'), P('N1pa12', 'N1', { ext: ['PA12'] }),
  P('Deb', 'DEB'), P('Deb2', 'DEB'), P('ElN2', 'N1', { form: 'N2' }), P('ElN3', 'N2', { form: 'N3' }), P('ElN4', 'N3', { form: 'N4' }),
  P('Caci', 'N2', { caci: '2026-01-01' }), P('SansNaissance', 'N3', { dn: '' }),
];
const R = load({ divers });
const id = R.by;
const name = (diverId) => divers.find((d) => d.id === diverId).nom;

/** Prépare la sortie de test : profondeur du site et participants { nom: 'PE' | 'ENS' }. */
function outing(prof, participants, pals = []) {
  const s = R.sortie;
  Object.assign(s, { prof, duree: 45, dp: '', dpS: false, pals });
  s.parts = Object.fromEntries(Object.entries(participants).map(([n, activity]) => [id(n), activity]));
  return s;
}
const explore = (...names) => Object.fromEntries(names.map((n) => [n, 'PE']));
// Les tableaux venant du contexte isolé (vm) sont recopiés pour être comparables avec deepEqual.
const blocking = (group, s) => [...R.checkGroup(group, s).filter((f) => f.isBlocking).map((f) => f.message)];

/** Toutes les palanquées sont conformes et chaque participant est placé au plus une fois. */
function assertLegal(groups, s) {
  for (const group of groups) assert.deepEqual(blocking(group, s), [], `palanquée ${[group.g, ...group.m].filter(Boolean).map(name)}`);
  const placed = groups.flatMap((g) => [g.g, ...g.m]).filter(Boolean);
  assert.equal(new Set(placed).size, placed.length, 'personne dans deux palanquées');
}
/** Noms des participants restés à placer. */
const unplaced = (groups, s) => [...R.unplacedParticipants({ ...s, pals: groups })].map(name).sort();

test('manque de guides : les plongeurs qui ont une aptitude PA plongent en autonomie, moins profond', () => {
  const s = outing(40, explore('Gp', 'N1a', 'N1b', 'N2a', 'N2b', 'N2c', 'N2d'));
  const groups = R.generateGroups(s);
  assertLegal(groups, s);
  assert.deepEqual(unplaced(groups, s), [], 'tout le monde est placé');
  const guided = groups.find((g) => g.g === id('Gp'));
  assert.ok(guided.m.includes(id('N1a')) && guided.m.includes(id('N1b')), 'les N1 (sans PA) avec le guide');
  assert.ok(groups.some((g) => !g.g && g.pp === 20), 'des N2 en autonomie à 20 m');
});

test('manque de guides : les plongeurs sans aptitude PA en surnombre restent à placer', () => {
  const s = outing(20, explore('Gp', 'N1a', 'N1b', 'N1c', 'N1d', 'N1e', 'N1f'));
  const groups = R.generateGroups(s);
  assertLegal(groups, s);
  assert.equal(groups.length, 1, 'une palanquée guidée');
  assert.equal(groups[0].m.length, 4, '4 plongeurs avec le guide');
  assert.equal(unplaced(groups, s).length, 2, '2 N1 sans guide');
});

test('formation ou baptême sans enseignant disponible : à placer, pas de palanquée illégale', () => {
  const s = outing(40, { ...explore('N3a', 'N3b', 'Deb'), ElN2: 'ENS' });
  const groups = R.generateGroups(s);
  assertLegal(groups, s);
  assert.deepEqual(unplaced(groups, s), ['Deb', 'ElN2']);
  assert.equal(groups.length, 1, 'les N3 en autonomie');
});

test('CACI expiré : le plongeur reste à placer', () => {
  const s = outing(40, explore('Caci', 'N3a', 'N3b', 'N2a'));
  const groups = R.generateGroups(s);
  assertLegal(groups, s);
  assert.deepEqual(unplaced(groups, s), ['Caci']);
});

test('un autonome seul rejoint une palanquée guidée qui a de la place, sans en changer la profondeur', () => {
  const s = outing(20, explore('Gp', 'N1a', 'N1b', 'N3a'));
  const groups = R.generateGroups(s);
  assertLegal(groups, s);
  assert.equal(groups.length, 1);
  assert.deepEqual(unplaced(groups, s), []);
  assert.equal(groups[0].pp, 20);
});

test('Compléter : les palanquées existantes sont gardées telles quelles, les autres plongeurs placés', () => {
  const mine = { id: 'perso', t: 'PE', g: id('Mf2'), m: [id('N3a')], pp: 55, dp: 50, hi: '', hs: '', pr: '', dr: '', pl: '', der: false };
  const s = outing(40, explore('Mf2', 'N3a', 'Gp', 'N1a', 'N2a', 'N2b', 'N3b', 'N3c'), [structuredClone(mine)]);
  const groups = R.completeGroups(s);
  assert.deepEqual(JSON.parse(JSON.stringify(groups[0])), mine, 'palanquée du DP inchangée');
  assertLegal(groups.slice(1), s);
  assert.deepEqual(unplaced(groups, s), [], 'tout le monde est placé');
  assert.ok(!groups.slice(1).some((g) => [g.g, ...g.m].includes(id('Mf2'))), 'Mf2 reste dans sa palanquée');
});

test('Compléter sans palanquée existante : comme générer', () => {
  const s = outing(40, explore('Gp', 'N1a', 'N3a', 'N3b'));
  const groups = R.completeGroups(s);
  assertLegal(groups, s);
  assert.deepEqual(unplaced(groups, s), []);
});

test('sorties tirées au hasard : jamais de palanquée illégale, chacun placé une fois au plus', () => {
  let seed = 42;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let run = 0; run < 300; run++) {
    const participants = {};
    for (const d of divers) if (random() < 0.6) participants[d.nom] = random() < 0.3 ? 'ENS' : 'PE';
    const s = outing([6, 12, 20, 25, 40, 50, 60][Math.floor(random() * 7)], participants);
    const groups = R.generateGroups(s);
    assertLegal(groups, s);
    // Compléter après avoir retiré une palanquée : toujours conforme.
    s.pals = groups.slice(1);
    assertLegal(R.completeGroups(s).slice(s.pals.length), s);
  }
});

test('Compléter : un plongeur retiré d\'une palanquée y retrouve sa place', () => {
  const participants = { ...explore('Gp', 'N1a', 'N1b', 'N2a', 'N3a', 'N3b', 'N3c', 'Ini', 'Deb'), Mf1: 'ENS', ElN2: 'ENS', ElN3: 'ENS' };
  const base = outing(40, participants);
  const generated = JSON.parse(JSON.stringify(R.generateGroups(base)));
  const unplacedAtFirst = unplaced(generated, base); // déjà sans place à la génération (manque d'enseignant…)
  for (const [index, group] of generated.entries()) {
    for (const memberId of group.m) {
      const s = outing(40, participants, JSON.parse(JSON.stringify(generated)));
      s.pals[index].m = s.pals[index].m.filter((id) => id !== memberId);
      const groups = R.completeGroups(s);
      assert.deepEqual(unplaced(groups, s), unplacedAtFirst, `${name(memberId)} replacé`);
      assertLegal(groups, s);
    }
  }
});

test('Compléter : une palanquée à l\'eau ou déjà ressortie n\'est plus modifiée', () => {
  const base = { id: 'partie', t: 'PE', g: id('Gp'), m: [id('N1a')], pp: 20, dp: 45, hi: '', hs: '', pr: '', dr: '', pl: '', der: false };
  const complete = (fields) => R.completeGroups(outing(20, explore('Gp', 'N1a', 'N1b'), [{ ...base, ...fields }]));
  assert.deepEqual([...complete({})[0].m], [id('N1a'), id('N1b')], 'pas encore partie : N1b la rejoint');
  assert.deepEqual([...complete({ hi: '10:00' })[0].m], [id('N1a')], 'à l\'eau');
  assert.deepEqual([...complete({ hi: '10:00', hs: '10:40' })[0].m], [id('N1a')], 'ressortie');
  assert.equal(complete({ hi: '10:00', g: null, m: [id('N1a')] })[0].g, null, 'pas d\'encadrant ajouté non plus');
});

test('Compléter : un encadrant retiré redevient l\'encadrant de sa palanquée (exploration, formation, baptême)', () => {
  const participants = { ...explore('Gp', 'N1a', 'N1b', 'Ini', 'Deb'), Mf1: 'ENS', ElN2: 'ENS' };
  const base = outing(40, participants);
  const generated = JSON.parse(JSON.stringify(R.generateGroups(base)));
  for (const [index, group] of generated.entries()) {
    if (!group.g) continue;
    const s = outing(40, participants, JSON.parse(JSON.stringify(generated)));
    s.pals[index].g = null;
    const groups = R.completeGroups(s);
    assert.equal(groups[index].g, group.g, `${name(group.g)} encadre à nouveau P${index + 1}`);
    assertLegal(groups, s);
  }
});

test('Compléter : un moniteur n\'est jamais ajouté comme élève d\'une formation', () => {
  const mine = { id: 'f', t: 'ENS', g: id('Mf2'), m: [id('ElN2')], pp: 20, dp: 45, hi: '', hs: '', pr: '', dr: '', pl: '', der: false };
  const s = outing(20, { Mf2: 'ENS', ElN2: 'ENS', Mf1: 'ENS' }, [mine]);
  const groups = R.completeGroups(s);
  assert.deepEqual([...groups[0].m], [id('ElN2')], 'Mf1 pas ajouté comme élève');
});

test('logique : un seul MF1 pour deux formations → il les forme ensemble ; l\'Initiateur fait le baptême', () => {
  const s = outing(40, { Mf1: 'ENS', ElN2: 'ENS', ElN3: 'ENS', Ini: 'PE', Deb: 'PE' });
  const groups = R.generateGroups(s);
  assertLegal(groups, s);
  assert.deepEqual(unplaced(groups, s), []);
  const training = groups.find((g) => g.g === id('Mf1'));
  assert.deepEqual([...training.m].map(name).sort(), ['ElN2', 'ElN3'], 'formations regroupées avec le MF1');
  assert.equal(groups.find((g) => g.m.includes(id('Deb'))).g, id('Ini'), 'baptême avec l\'Initiateur');
});

test('logique : pas de formation sans intérêt (élève N3 à 6 m avec un Initiateur)', () => {
  const s = outing(40, { Ini: 'ENS', ElN3: 'ENS', ...explore('N3a', 'N3b') });
  const groups = R.generateGroups(s);
  assertLegal(groups, s);
  assert.ok(!groups.some((g) => g.t === 'ENS'), 'pas de formation');
  assert.deepEqual(unplaced(groups, s), ['ElN3'], 'l\'élève reste à placer, au DP de décider');
});

test('logique : le guide est celui qui guide le plus profond (un GP plutôt qu\'un Initiateur)', () => {
  const s = outing(20, explore('Ini', 'Gp', 'N1a', 'N1b'));
  const groups = R.generateGroups(s);
  assertLegal(groups, s);
  const guided = groups.find((g) => g.m.includes(id('N1a')));
  assert.equal(guided.g, id('Gp'));
  assert.equal(guided.pp, 20, 'à la profondeur du site, pas à 6 m');
});

test('logique : élèves sans formation renseignée groupés par niveau', () => {
  const s = outing(20, { Mf1: 'ENS', Mf2: 'ENS', N2a: 'ENS', Deb2: 'ENS' });
  const groups = R.generateGroups(s);
  assertLegal(groups, s);
  assert.ok(!groups.some((g) => g.m.includes(id('N2a')) && g.m.includes(id('Deb2'))), 'pas de N2 avec un débutant');
});

test('sorties tirées au hasard : aucune formation moins profonde que ce que les élèves font déjà', () => {
  let seed = 99;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let run = 0; run < 300; run++) {
    const participants = {};
    for (const d of divers) if (random() < 0.6) participants[d.nom] = d.form || random() < 0.2 ? 'ENS' : 'PE';
    const s = outing([6, 12, 20, 25, 40, 50, 60][Math.floor(random() * 7)], participants);
    const site = Math.min(s.prof, 60);
    for (const g of R.generateGroups(s).filter((g) => g.t === 'ENS')) {
      for (const memberId of g.m) {
        const pe = R.aptitudes(divers.find((d) => d.id === memberId)).pe;
        assert.ok(g.pp >= Math.min(site, 40, pe), `${name(memberId)} (PE-${pe}) en formation à ${g.pp} m, site ${s.prof} m`);
      }
    }
  }
});
