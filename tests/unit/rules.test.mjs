// Contrôles réglementaires : Code du sport, texte consolidé (arrêté du 17 octobre 2025).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, P } from './load.mjs';

const divers = [
  P('Mf2', 'N4', { enc: 'MF2', nx: 'PNC' }), P('Mf1', 'N4', { enc: 'MF1' }), P('IniGp', 'N4', { enc: 'INI' }),
  P('Ini', 'N3', { enc: 'INI' }), P('Gp', 'N4'), P('Gp2', 'N4'), P('Dp', 'N5', { nx: 'PNC' }),
  P('N3a', 'N3'), P('N3b', 'N3'), P('N2a', 'N2'), P('N2b', 'N2'), P('N2jeune', 'N2', { dn: '2010-03-01' }),
  P('N1a', 'N1'), P('N1b', 'N1'), P('N1pa12', 'N1', { ext: ['PA12'] }), P('Pn', 'N2', { nx: 'PN' }),
  P('Deb', 'DEB'), P('ElN2', 'N1', { form: 'N2' }), P('ElN4', 'N3', { form: 'N4' }), P('Caci', 'N2', { caci: '2026-01-01' }),
];
const R = load({ divers });
const ok = (e, msg) => assert.equal(e.length, 0, `${msg || ''} — obtenu ${JSON.stringify(e)}`);
const ko = (e, re, msg) => assert.ok(e.some(x => re.test(x)), `${msg} — attendu ${re}, obtenu ${JSON.stringify(e)}`);

test('aptitudes des brevets (III-14b)', () => {
  const c = n => R.aptitudes(divers.find(d => d.nom == n));
  assert.equal(c('N1a').pe, 20); assert.equal(c('N1a').pa, 0);
  assert.equal(c('N2a').pe, 40); assert.equal(c('N2a').pa, 20);
  assert.equal(c('N3a').pe, 60); assert.equal(c('N3a').pa, 60);
  assert.equal(c('N1pa12').pa, 12);
});

test('niveau E des enseignants (III-15b)', () => {
  const e = n => R.aptitudes(divers.find(d => d.nom == n)).teacherLevel;
  assert.deepEqual([e('Ini'), e('IniGp'), e('Mf1'), e('Mf2'), e('Gp')], [1, 2, 3, 4, 0]);
});

test('exploration encadrée : encadrant selon l\'espace (III-16b)', () => {
  ok(R.errors('PE', 'Ini', ['Deb'], 6), 'E1 à 6 m');
  ko(R.errors('PE', 'Ini', ['N1a'], 20), /ne peut pas encadrer/, 'E1 à 20 m');
  ok(R.errors('PE', 'Gp', ['N2a', 'N2b'], 40), 'GP à 40 m');
  ko(R.errors('PE', 'Gp', ['N3a', 'N3b'], 50), /E4 uniquement/, 'GP au-delà de 40 m');
  ko(R.errors('PE', 'Mf1', ['N3a', 'N3b'], 50), /E4 uniquement/, 'E3 au-delà de 40 m');
  ok(R.errors('PE', 'Mf2', ['N3a', 'N3b'], 55), 'E4 à 55 m');
  ko(R.errors('PE', 'Gp', ['N1a'], 25), /PE-20/, 'N1 encadré limité à 20 m');
});

test('effectif et plongeur supplémentaire GP/P4', () => {
  ok(R.errors('PE', 'Gp', ['N1a', 'N1b', 'N2a', 'N2b', 'Gp2'], 20), '4 + GP supplémentaire');
  ko(R.errors('PE', 'Gp', ['N1a', 'N1b', 'N2a', 'N2b', 'N3a'], 20), /max/, '5e plongeur non GP');
  ko(R.errors('PE', 'Mf2', ['N3a', 'N3b', 'N2a', 'N2b', 'Gp2'], 50), /pas de plongeur supplémentaire/, 'pas de 5e au-delà de 40 m');
});

test('autonomie : aptitudes PA, effectif, âge (A322-73, A322-89)', () => {
  ok(R.errors('PA', null, ['N2a', 'N2b'], 20));
  ko(R.errors('PA', null, ['N2a', 'N2b'], 30), /PA-20/);
  ko(R.errors('PA', null, ['N1a', 'N1b'], 12), /pas d'aptitude PA/);
  ok(R.errors('PA', null, ['N1pa12', 'N2a'], 12), 'N1 PA-12 à 12 m');
  ko(R.errors('PA', null, ['N2a', 'N2b', 'N3a', 'N3b'], 20), /3 plongeurs maximum/);
  ok(R.errors('PA', null, ['N2jeune', 'N2a'], 20), '16 ans à 20 m');
  ko(R.errors('PA', null, ['N2jeune', 'N3a'], 20).concat(R.errors('PA', null, ['N3a', 'N2jeune'], 40)), /17 ans minimum/, '16 ans à 40 m');
});

test('enseignement : niveau E selon l\'espace (III-16a), formation N4 : E3 à 40 m, E4 au-delà', () => {
  ok(R.errors('ENS', 'IniGp', ['ElN2'], 20));
  ko(R.errors('ENS', 'IniGp', ['ElN2'], 40), /E3 requis/);
  ok(R.errors('ENS', 'Mf1', ['ElN4'], 40), 'formation N4 à 40 m avec E3');
  ko(R.errors('ENS', 'Mf1', ['ElN4'], 50), /E4 requis/, 'formation N4 au-delà de 40 m');
  ok(R.errors('ENS', 'Mf2', ['ElN4'], 55));
  ok(R.errors('BAP', 'Ini', ['Deb'], 6), 'baptême par E1');
  ko(R.errors('BAP', 'Gp', ['Deb'], 6), /E1 minimum/, 'GP sans qualification d\'enseignant');
  ko(R.errors('BAP', 'Ini', ['Deb'], 10), /6 m maximum/);
});

test('nitrox (III-17, A322-92)', () => {
  ok(R.errors('PE', 'Mf2', ['Pn'], 30, 32));
  ko(R.errors('PE', 'Gp', ['Pn'], 30, 32), /PN-C requis/, 'encadrant non PN-C');
  ko(R.errors('PE', 'Mf2', ['N2a'], 30, 32), /pas d'aptitude nitrox/);
  ko(R.errors('PE', 'Mf2', ['Pn'], 20, 50), /PN limité à 40 %/);
  ko(R.errors('PE', 'Mf2', ['Pn'], 40, 36), /PpO₂/, 'PpO2 > 1,6');
  ko(R.errors('BAP', 'Ini', ['Deb'], 6, 32), /E2 \+ PN-C/, 'baptême nitrox');
});

test('nitrox confirmé à partir du N2 (FFESSM)', () => {
  assert.equal(R.isNitroxAllowed('N1', 'PNC'), false); assert.equal(R.isNitroxAllowed('N1', 'PN'), true); assert.equal(R.isNitroxAllowed('N2', 'PNC'), true);
  assert.equal(R.canTrainNitrox(P('a', 'N1')), true, 'N1 peut se former au PN');
  assert.equal(R.canTrainNitrox(P('b', 'N1', { nx: 'PN' })), false, 'N1 PN ne peut pas se former au PN-C');
  assert.equal(R.canTrainNitrox(P('c', 'N2', { nx: 'PN' })), true);
});

test('CACI expiré et 60 m max', () => {
  ko(R.errors('PE', 'Gp', ['Caci'], 20), /CACI expiré/);
  ko(R.errors('PE', 'Mf2', ['N3a'], 65), /60 m maximum/);
});

test('directeur de plongée (III-15a)', () => {
  const s = R.sortie, dp = n => { s.dp = R.by(n); s.parts = { [s.dp]: 'PE' }; return R.checkOuting(s).filter(v => v.isBlocking).map(v => v.message); };
  s.pals = [{ t: 'PE', g: null, m: [], gaz: 21 }];
  ok(dp('Dp'), 'N5 en exploration');
  ko(dp('Gp'), /N5, MF1 ou MF2/);
  s.pals.push({ t: 'ENS', g: null, m: [], gaz: 21 });
  ko(dp('Dp'), /MF1 minimum/, 'N5 avec enseignement');
  s.pals = [{ t: 'PE', g: null, m: [], gaz: 32 }];
  ko(dp('Mf1'), /PN-C/, 'DP non PN-C en nitrox');
  s.dp = R.by('Dp'); s.parts = {};
  ko(R.checkOuting(s).filter(v => v.isBlocking).map(v => v.message), /absent/, 'DP absent');
});

test('génération automatique : formation N4 sans E4 → 40 m avec E3', () => {
  const s = R.sortie;
  s.parts = { [R.by('ElN4')]: 'ENS', [R.by('Mf1')]: 'ENS' }; s.prof = 60;
  const [p] = R.generateGroups(s);
  assert.equal(p.pp, 40); assert.equal(p.g, R.by('Mf1'));
  ok(R.checkGroup(p, s).filter(v => v.isBlocking).map(v => v.message));
});

test('activités proposées : exploration ou formation, pour tous', () => {
  for (const n of ['N1a', 'Deb', 'Mf1', 'Gp']) assert.equal([...R.activitiesFor(divers.find(d => d.nom == n))].join(' '), 'PE ENS', n);
});

test('nature d\'une palanquée d\'exploration déduite de sa composition', () => {
  const k = (g, m) => R.groupKind({ t: 'PE', g: g && R.by(g), m: m.map(R.by) });
  assert.equal(k('Gp', ['N1a']), 'PE', 'avec guide : encadrée');
  assert.equal(k(null, ['N3a', 'N3b']), 'PA', 'sans guide : autonome');
  assert.equal(k('Ini', ['Deb']), 'BAP', 'avec un débutant : baptême');
  assert.equal(R.groupKind({ t: 'ENS', g: null, m: [] }), 'ENS');
});

test('génération : guides pour ceux qui ne peuvent pas aller aussi profond en autonomie, autonomie pour les autres', () => {
  const s = R.sortie; s.prof = 40; s.pals = []; s.dpS = false;
  s.parts = Object.fromEntries(['Gp', 'N1a', 'N1b', 'N2a', 'N2b', 'Gp2', 'N3a', 'N3b'].map(n => [R.by(n), 'PE']));
  const P = R.generateGroups(s);
  assert.equal(P.length, 2);
  const g = P.find(p => p.g), a = P.find(p => !p.g);
  assert.ok([R.by('Gp'), R.by('Gp2')].includes(g.g), 'guidée par un GP');
  assert.equal([...g.m].sort().join(), ['N1a', 'N1b', 'N2a', 'N2b'].map(R.by).sort().join(), 'N1 et N2 (PA-20) guidés à 40 m');
  assert.equal(a.m.length, 3, 'N3 + GP restant en autonomie');
  for (const p of P) ok(R.checkGroup(p, s).filter(v => v.isBlocking).map(v => v.message));
});

test('profondeur du site et durée de référence appliquées, plafonnées par les prérogatives', () => {
  const s = R.sortie; s.prof = 40; s.duree = 50; s.dpS = false;
  s.parts = Object.fromEntries([['Gp', 'PE'], ['N1a', 'PE'], ['N3a', 'PE'], ['N3b', 'PE'], ['Ini', 'PE'], ['Deb', 'PE']].map(([n, r]) => [R.by(n), r]));
  const P = R.generateGroups(s), at = n => P.find(p => [p.g, ...p.m].includes(R.by(n)));
  for (const p of P) assert.equal(p.dp, 50, 'durée de référence');
  assert.equal(at('N1a').pp, 20, 'N1 guidé : 20 m');
  assert.equal(at('N3a').pp, 40, 'N3 autonomes : profondeur du site');
  assert.equal(at('Deb').pp, 6, 'baptême : 6 m');
  s.prof = 60; assert.equal(R.reachableDepth(at('N3a'), s), 60, 'site plus profond');
  s.prof = 12; assert.equal(R.reachableDepth(at('N1a'), s), 12, 'site moins profond');
});

test('sans encadrant : débutant → baptême sans enseignant, sans aptitude PA → guide requis, même sans profondeur', () => {
  ko(R.errors('PE', null, ['Deb', 'N1a'], 0), /enseignant requis/, 'débutant et N1 seuls');
  ko(R.errors('PE', null, ['Deb'], 6), /enseignant requis/, 'débutant seul');
  ko(R.errors('PE', null, ['N1a', 'N1b'], 0), /guide ou moniteur requis/, 'N1 sans PA, profondeur non renseignée');
  ko(R.errors('PE', null, ['N1a', 'N2a'], 20), /N1a : pas d'aptitude PA, guide ou moniteur requis/, 'un N1 sans PA avec un N2');
  const k = m => R.groupKind({ t: 'PE', g: null, m: m.map(R.by) });
  assert.equal(k(['Deb', 'N1a']), 'BAP', 'avec un débutant : baptême');
  assert.equal(k(['N1a', 'N2a']), 'PE', 'un plongeur sans PA : exploration encadrée (guide manquant)');
  assert.equal(k(['N1pa12', 'N2a']), 'PA', 'tous avec une aptitude PA : autonomie');
});

test('autonomie : 2 plongeurs minimum', () => {
  ko(R.errors('PA', null, ['N2a'], 20), /2 plongeurs minimum/);
  ko(R.errors('PA', null, ['N3a'], 0), /2 plongeurs minimum/, 'même sans profondeur');
});

test('messages de non-conformité sans citation d\'article', () => {
  const s = R.sortie;
  const messages = [
    R.errors('PE', 'Mf2', ['N3a'], 65), R.errors('PA', null, ['N2a', 'N2b', 'N3a', 'N3b'], 20),
    R.errors('PA', null, ['N2jeune', 'N3a'], 40), R.errors('PE', 'Mf2', ['Pn'], 40, 36), R.errors('PE', null, ['Deb'], 6),
  ].flat();
  s.dp = R.by('Gp'); s.parts = { [s.dp]: 'PE' }; s.pals = [{ t: 'ENS', g: null, m: [], gaz: 32 }];
  messages.push(...R.checkOuting(s).map(f => f.message));
  assert.ok(messages.length >= 8, `${messages.length} messages`);
  for (const message of messages) assert.doesNotMatch(message, /\bart\.|annexe|A322|III-\d/, message);
});

test('âge : le jour de l\'anniversaire, quel que soit le fuseau horaire (métropole, Antilles, Polynésie, Nouvelle-Calédonie)', () => {
  const { ageAt } = load({ divers: [] });
  const previousZone = process.env.TZ;
  try {
    for (const zone of ['Europe/Paris', 'America/Martinique', 'Pacific/Tahiti', 'Pacific/Noumea']) {
      process.env.TZ = zone;
      const diver = P('Majeur', 'N3', { dn: '2008-03-01' });
      assert.equal(ageAt(diver, '2026-03-01'), 18, `${zone} : 18 ans le jour de ses 18 ans`);
      assert.equal(ageAt(diver, '2026-02-28'), 17, `${zone} : 17 ans la veille`);
      assert.equal(ageAt(P('Ado', 'N2', { dn: '2010-12-06' }), '2026-12-05'), 15, `${zone} : veille de ses 16 ans`);
    }
  } finally {
    if (previousZone === undefined) delete process.env.TZ;
    else process.env.TZ = previousZone;
  }
});

test('PpO₂ maximale choisie par le DP : profondeur max au nitrox plus faible, jamais au-delà de 1,6 bar', () => {
  try {
    R.setSettings({ ppo2: 1.4 });
    ko(R.errors('PE', 'Mf2', ['Pn'], 34, 32), /Nitrox 32 % : 33 m max \(PpO₂ 1,4 bar\)/, '1,4 bar : 33 m au nitrox 32 %');
    ok(R.errors('PE', 'Mf2', ['Pn'], 33, 32), '33 m au nitrox 32 % sous 1,4 bar');
    R.setSettings({ ppo2: 2 });
    ok(R.errors('PE', 'Mf2', ['Pn'], 40, 32), 'valeur hors choix : 1,6 bar (40 m au nitrox 32 %)');
    ko(R.errors('PE', 'Mf2', ['Pn'], 41, 32), /40 m max \(PpO₂ 1,6 bar\)/, 'jamais au-delà de 1,6 bar');
  } finally {
    R.setSettings({});
  }
});
