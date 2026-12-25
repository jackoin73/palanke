// Vérification des données lues : stockage, sauvegarde, sortie partagée (data.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const context = { Math, Date, Object, JSON, String, Array, Set, Map, Number };
vm.createContext(context);
for (const file of ['utils.js', 'rules.js', 'data.js', 'backup.js']) {
  vm.runInContext(readFileSync(new URL(`../../src/js/${file}`, import.meta.url), 'utf8'), context);
}
vm.runInContext('globalThis.api = { cleanAppState, cleanSharedOuting }', context);
const { cleanAppState, cleanSharedOuting } = context.api;
/** Recopie un résultat du contexte isolé pour pouvoir le comparer avec deepEqual. */
const plain = (value) => JSON.parse(JSON.stringify(value));
const demo = JSON.parse(readFileSync(new URL('../../src/examples/plongeurs-exemple.json', import.meta.url), 'utf8'));

const PIEGE = '"><img src=x onerror=alert(1)>';

test('données valides gardées telles quelles (fichier d\'exemple)', () => {
  const clean = plain(cleanAppState(demo));
  assert.deepEqual(clean.divers, demo.divers);
  assert.deepEqual(clean.sorties, demo.sorties.map((outing) => ({ duree: 45, ...outing })), 'seule la durée de référence manquante est ajoutée');
  assert.equal(clean.cur, demo.cur);
  assert.deepEqual(plain(cleanAppState(clean)), clean, 'nettoyer deux fois ne change rien');
});

test('pas des données Palanké : refusées', () => {
  for (const raw of [null, [], 'texte', 12, {}, { divers: 'x' }, { sorties: [] }]) {
    assert.throws(() => cleanAppState(raw), /pas des données Palanké/, JSON.stringify(raw));
  }
  for (const raw of [null, {}, { palanke: 'sortie' }, { palanke: 'sortie', divers: [], sortie: [] }]) {
    assert.throws(() => cleanSharedOuting(raw), /pas une sortie Palanké/, JSON.stringify(raw));
  }
});

test('fichier piégé : identifiants, dates, heures, nombres et niveaux invalides écartés', () => {
  const clean = plain(
    cleanAppState({
      club: { pas: 'un texte' },
      divers: [
        { id: 'ok1', nom: PIEGE, prenom: 'Léa', niv: PIEGE, enc: PIEGE, ext: [PIEGE, 'PA20'], nx: PIEGE, form: PIEGE, dn: PIEGE, caci: '2027-13-01', tel: 42 },
        { id: PIEGE, nom: 'Sans', prenom: 'Identifiant', niv: 'N2' },
        { id: 'constructor', nom: 'Nom', prenom: 'Réservé', niv: 'N2' },
        { id: 'ok1', nom: 'Doublon', prenom: '', niv: 'N3' },
        'pas un plongeur',
        null,
      ],
      sorties: [
        {
          id: PIEGE, date: PIEGE, site: 'x'.repeat(500), n: PIEGE, prof: -5, duree: 'longue', dp: PIEGE,
          parts: { ok1: 'PE', [PIEGE]: 'PE', inconnu: 'ENS' },
          pals: [
            { id: 'p1', t: PIEGE, g: PIEGE, m: ['ok1', 'inconnu', PIEGE], pp: '20', dp: 45, gaz: 5, hi: PIEGE, hs: '25:00', pr: PIEGE, dr: '', pl: PIEGE, der: 'oui' },
            { id: 'p2', t: 'ENS', g: null, m: ['ok1'], pp: 12 }, // déjà placé dans p1
            'pas une palanquée',
          ],
        },
      ],
      cur: PIEGE,
      sheetOrientation: PIEGE,
    }),
  );

  assert.equal(clean.club, '');
  assert.equal(clean.divers.length, 4, 'les éléments qui ne sont pas des plongeurs sont ignorés');
  const [lea, sansId, reserve, doublon] = clean.divers;
  assert.equal(lea.id, 'ok1');
  assert.equal(lea.nom, PIEGE, 'un texte libre reste un texte (échappé à l\'affichage)');
  assert.equal(lea.niv, 'N1', 'niveau inconnu → N1');
  assert.equal(lea.enc, '');
  assert.deepEqual(lea.ext, ['PA20'], 'qualifications connues seulement');
  assert.ok(!('nx' in lea) && !('fnx' in lea), 'nitrox retiré de l\'appli : ancien champ abandonné');
  assert.equal(lea.form, '');
  assert.equal(lea.dn, '');
  assert.equal(lea.caci, '', 'mois 13 : pas une date');
  assert.equal(lea.tel, '42');
  for (const diver of [sansId, reserve, doublon]) assert.match(diver.id, /^[a-z0-9]+$/, `${diver.prenom} : nouvel identifiant`);
  assert.notEqual(doublon.id, 'ok1', 'identifiant en double remplacé');

  const [outing] = clean.sorties;
  assert.match(outing.id, /^[a-z0-9]+$/);
  assert.equal(outing.date, '');
  assert.equal(outing.site.length, 200, 'texte raccourci');
  assert.equal(outing.n, 1);
  assert.equal(outing.prof, '');
  assert.equal(outing.duree, 45);
  assert.equal(outing.dp, '');
  assert.deepEqual(outing.parts, { ok1: 'PE' }, 'participants : plongeurs connus seulement');
  assert.equal(outing.pals.length, 2);
  assert.deepEqual(outing.pals[0], {
    id: 'p1', t: 'PE', g: null, m: ['ok1'], pp: '20', dp: 45, hi: '', hs: '', pr: '', dr: '', pl: PIEGE, der: false,
  });
  assert.ok(!('gaz' in outing.pals[0]), 'mélange (nitrox retiré de l\'appli) : ancien champ abandonné');
  assert.deepEqual(outing.pals[1].m, [], 'un plongeur ne peut être que dans une palanquée');
  assert.equal(clean.cur, outing.id, 'sortie affichée : une sortie qui existe');
  assert.equal(clean.sheetOrientation, undefined);
});

test('sortie partagée : seules les références aux plongeurs du fichier sont gardées', () => {
  const shared = plain(
    cleanSharedOuting({
      palanke: 'sortie',
      club: 'Club',
      divers: [{ id: 'a', nom: 'André', prenom: 'Camille', niv: 'N4' }, { id: 'b', nom: 'Blanc', prenom: 'Romain', niv: 'N2' }],
      sortie: { id: 's1', date: '2026-12-05', n: 1, dp: 'absent', parts: { a: 'PE', b: 'PE', x: 'PE' }, pals: [{ id: 'p1', g: 'a', m: ['b', 'x'] }] },
    }),
  );
  assert.deepEqual(Object.keys(shared.sortie.parts), ['a', 'b'], 'un plongeur absent du fichier ne peut pas désigner un plongeur local');
  assert.equal(shared.sortie.dp, '');
  assert.deepEqual(shared.sortie.pals[0].m, ['b']);
  assert.equal(shared.sortie.pals[0].g, 'a');
});

test('remarque d\'une palanquée : texte gardé (raccourci), absente si vide ou invalide', () => {
  const groups = (pals) =>
    plain(cleanAppState({ divers: [], sorties: [{ id: 's1', date: '2026-12-05', n: 1, parts: {}, pals }] })).sorties[0].pals;
  const [kept, long, blank, invalid] = groups([
    { id: 'p1', rq: '  Bouée orange  ' },
    { id: 'p2', rq: 'x'.repeat(500) },
    { id: 'p3', rq: '   ' },
    { id: 'p4', rq: { pas: 'un texte' } },
  ]);
  assert.equal(kept.rq, 'Bouée orange');
  assert.equal(long.rq.length, 120, 'raccourcie pour tenir dans la case de la fiche');
  assert.ok(!('rq' in blank), 'remarque vide : champ absent');
  assert.ok(!('rq' in invalid), 'remarque invalide : champ absent');
});

test('paramètres du DP : valeurs par défaut si absents (anciennes sauvegardes), valeurs invalides écartées', () => {
  const defaults = { retard: 5, age: 'mineurs', formation: true, prof: 40, duree: 45 };
  assert.deepEqual(plain(cleanAppState({ divers: [] }).reglages), defaults, 'sauvegarde sans paramètres');
  const chosen = { retard: 10, age: 'tous', formation: false, prof: 25, duree: 50 };
  assert.deepEqual(plain(cleanAppState({ divers: [], reglages: chosen }).reglages), chosen, 'paramètres valides gardés');
  const invalid = { retard: 7, age: '<b>', formation: 1, prof: 500, duree: -3 };
  assert.deepEqual(plain(cleanAppState({ divers: [], reglages: invalid }).reglages), defaults, 'valeurs inconnues refusées');
  const oldNitrox = { ...chosen, ppo2: 1.4, nitrox: false };
  assert.deepEqual(plain(cleanAppState({ divers: [], reglages: oldNitrox }).reglages), chosen, 'anciens paramètres nitrox abandonnés');
  assert.deepEqual(plain(cleanAppState({ divers: [], reglages: 'texte' }).reglages), defaults);
});

test('sites favoris : sites nommés gardés, doublons et valeurs invalides écartés', () => {
  const sites = plain(
    cleanAppState({
      divers: [],
      sites: [
        { id: 's1', nom: ' Épave du Donator ', prof: 40, bateau: 'Le Mérou II' },
        { id: 's1', nom: 'La Gabinière', prof: '25', bateau: '' },
        { id: 's3', nom: 'EPAVE DU DONATOR', prof: 30 },
        { id: 's4', nom: '', prof: 20 },
        { id: 's5', nom: 'Tombant', prof: 500, bateau: { pas: 'un texte' } },
        'texte',
      ],
    }).sites,
  );
  assert.deepEqual(sites.map((site) => site.nom), ['Épave du Donator', 'La Gabinière', 'Tombant'], 'doublon de nom (sans accents ni majuscules) et site sans nom écartés');
  assert.deepEqual(sites[0], { id: 's1', nom: 'Épave du Donator', prof: 40, bateau: 'Le Mérou II' });
  assert.notEqual(sites[1].id, 's1', 'identifiant en double remplacé');
  assert.deepEqual([sites[2].prof, sites[2].bateau], ['', ''], 'profondeur hors limites et bateau invalide écartés');
  assert.deepEqual(plain(cleanAppState({ divers: [] }).sites), [], 'sauvegarde sans sites favoris');
});

test('paramètres du DP : alerte de retard désactivée gardée', () => {
  assert.equal(cleanAppState({ divers: [], reglages: { retard: 'off' } }).reglages.retard, 'off');
  assert.equal(cleanAppState({ divers: [], reglages: { retard: 'non' } }).reglages.retard, 5, 'valeur inconnue : 5 min');
});

test('paramètres du DP : profondeur et durée saisies avec une virgule converties en nombre', () => {
  const settings = cleanAppState({ divers: [], reglages: { prof: '25,5', duree: '50' } }).reglages;
  assert.deepEqual([settings.prof, settings.duree], [25.5, 50]);
});

test('dérogation : erreurs acceptées gardées, valeurs invalides écartées', () => {
  const read = (fields) => cleanAppState({ divers: [], sorties: [{ pals: [{ ...fields }] }] }).sorties[0].pals[0];
  assert.deepEqual([...read({ der: true, derOk: ['61 m : Air : 60 m maximum'] }).derOk], ['61 m : Air : 60 m maximum']);
  assert.equal('derOk' in read({ der: true }), false, 'ancienne sauvegarde');
  assert.equal('derOk' in read({ der: true, derOk: 'x' }), false);
  assert.equal('derOk' in read({ der: false, derOk: ['x'] }), false);
});
