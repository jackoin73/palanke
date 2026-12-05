/**
 * Charge les scripts navigateur rules.js et planner.js dans un contexte Node isolé,
 * avec des remplaçants minimaux des fonctions qu'ils utilisent (date du jour, fichier des plongeurs…).
 */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/**
 * @param {{divers: object[], date?: string, prof?: number, dp?: string}} options
 *   divers : fichier des plongeurs ; date : date du jour et de la sortie ; prof : profondeur du site ; dp : id du DP.
 * @returns l'API des règles, plus `errors(…)`, `sortie` (sortie de test) et `by(nom)` (id d'un plongeur) ;
 *   `setSettings({ppo2, retard})` change les paramètres du DP (aucun par défaut : valeurs réglementaires).
 */
export function load({ divers, date = '2026-12-05', prof = 40, dp = '' }) {
  const context = { Math, Date, Object, JSON, String, Array, Set, Map };
  context.globalThis = context;
  vm.createContext(context);

  // Remplaçants de utils.js et state.js.
  vm.runInContext(
    `
    const todayIso = () => '${date}';
    const newId = () => Math.random().toString(36).slice(2, 9);
    const displayName = (diver) => (diver ? diver.prenom + ' ' + diver.nom : '?');
    var testDivers = [];
    const findDiver = (id) => testDivers.find((diver) => diver.id == id);
    var testSettings = {};
    const currentSettings = () => testSettings;`,
    context,
  );
  for (const file of ['rules.js', 'planner.js']) {
    vm.runInContext(readFileSync(new URL(`../../src/js/${file}`, import.meta.url), 'utf8'), context);
  }
  vm.runInContext(
    `globalThis.api = {
      aptitudes, isNitroxAllowed, canTrainNitrox, ageAt, canGuideAt, requiredTeacherLevel, activitiesFor,
      checkGroup, checkOuting, generateGroups, completeGroups, unplacedParticipants, groupKind, reachableDepth,
      setDivers: (divers) => { testDivers = divers; },
      setSettings: (settings) => { testSettings = settings; },
    }`,
    context,
  );

  const api = context.api;
  api.setDivers(divers);
  const sortie = { date, prof, dp, parts: {}, pals: [] };
  const by = (nom) => divers.find((diver) => diver.nom == nom).id;

  /**
   * Messages bloquants d'une palanquée de test.
   * @param {string} type 'PE' | 'PA' | 'ENS' | 'BAP'
   * @param {?string} leader nom de l'encadrant
   * @param {string[]} members noms des plongeurs
   * @param {number} depth profondeur prévue
   * @param {number} [oxygen] % d'O₂
   */
  api.errors = (type, leader, members, depth, oxygen = 21) =>
    api
      .checkGroup({ t: type, g: leader && by(leader), m: members.map(by), pp: depth, dp: 45, gaz: oxygen }, sortie)
      .filter((finding) => finding.isBlocking)
      .map((finding) => finding.message);
  api.sortie = sortie;
  api.by = by;
  return api;
}

let nextId = 0;
/** Crée un plongeur de test (N2 sans qualification particulière par défaut, CACI valide). */
export const P = (nom, niv, options = {}) => ({
  id: 'd' + nextId++,
  nom,
  prenom: '',
  niv,
  enc: '',
  ext: [],
  nx: '',
  form: '',
  fnx: false,
  dn: '1980-01-01',
  caci: '2030-01-01',
  ...options,
});
