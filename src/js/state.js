/**
 * Palanké — état de l'application et stockage local.
 *
 * Toutes les données (plongeurs, sorties, palanquées) vivent dans l'objet `state`,
 * enregistré en JSON dans le localStorage du navigateur : rien ne quitte l'appareil.
 * Dépend de js/rules.js (pour la mise à niveau des anciennes données).
 */

/* =========================================================================
 * Environnement : production ou version de test
 * ========================================================================= */

/**
 * La version de test (/palanke/dev/) enregistre ses données sous une autre clé,
 * pour ne jamais toucher à celles de la production.
 */
const ENVIRONMENT = /\/dev\//.test(location.pathname) ? 'dev' : 'prod';
const STORAGE_KEY = ENVIRONMENT === 'dev' ? 'palq-dev' : 'palq';
if (ENVIRONMENT === 'dev') document.documentElement.classList.add('dev');

/* =========================================================================
 * Données enregistrées
 * ========================================================================= */

/**
 * @typedef {Object} AppState
 * @property {string} club         Nom du club (en-tête de la fiche de sécurité).
 * @property {Diver[]} divers      Fichier des plongeurs.
 * @property {Outing[]} sorties    Plongées.
 * @property {?string} cur         Identifiant de la plongée affichée.
 * @property {'paysage'|'portrait'} [sheetOrientation] Format de la fiche de sécurité (paysage par défaut).
 */

/** @type {AppState} */
let state = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') || { club: '', divers: [], sorties: [], cur: null };

/** Enregistre l'état dans le navigateur. À appeler après chaque modification. */
const saveState = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

/**
 * Remplace toutes les données (restauration d'une sauvegarde, données d'exemple).
 * @param {AppState} data
 */
function replaceState(data) {
  state = data;
  migrateState();
  saveState();
}

/**
 * Met à niveau les données enregistrées par les anciennes versions de l'appli.
 * Chaque étape est sans effet sur des données déjà à jour.
 */
function migrateState() {
  state.divers.forEach(migrateDiver);
  state.sorties.forEach(migrateOuting);
}

/** @param {Diver} diver */
function migrateDiver(diver) {
  // Anciennes versions : E2 / E3 / E4 étaient des niveaux de plongeur.
  if (['E2', 'E3', 'E4'].includes(diver.niv)) {
    diver.enc = diver.niv;
    diver.niv = 'N4';
  }

  // Anciennes versions : liste « apt » mêlant aptitudes et qualifications.
  const oldAptitudes = diver.apt || [];
  delete diver.apt;
  if (oldAptitudes.includes('E1') && !diver.enc) diver.enc = 'E1';

  // Qualification d'enseignant : E1..E4 → INI / MF1 / MF2, puis cohérence avec le niveau.
  diver.enc = { E1: 'INI', E2: 'INI', E3: 'MF1', E4: 'MF2' }[diver.enc] || diver.enc || '';
  if (!isTeachingAllowed(diver.niv, diver.enc)) diver.enc = '';

  diver.nx = { NX: 'PN', NXC: 'PNC' }[diver.nx] || diver.nx || '';
  diver.ext ??= oldAptitudes.filter((code) => (EXTRA_QUALIFICATIONS[diver.niv] || []).includes(code));
  diver.dn ??= '';

  // Formation : l'ancien champ texte pouvait contenir le nitrox.
  if (diver.form === 'Nitrox conf.') diver.form = '';
  if (diver.form === 'Nitrox') {
    diver.fnx = true;
    diver.form = '';
  }
  if (diver.form && !NEXT_LEVEL[diver.niv]?.includes(diver.form) && !TRAINING_DEPTH[diver.form]) diver.form = '';

  // Nitrox confirmé et sa formation réservés aux N2 et plus.
  if (!isNitroxAllowed(diver.niv, diver.nx)) diver.nx = 'PN';
  if (!canTrainNitrox(diver)) diver.fnx = false;
}

/** @param {Outing} outing */
function migrateOuting(outing) {
  // Anciennes activités : ENC (encadrant), PA, BAP → exploration ; SUR (surface) → interrupteur du DP.
  for (const id in outing.parts) {
    const activity = outing.parts[id];
    if (activity === 'SUR') {
      if (id === outing.dp) {
        outing.dpS = true;
        outing.parts[id] = 'PE';
      } else {
        delete outing.parts[id];
      }
    } else if (activity !== 'ENS') {
      outing.parts[id] = 'PE';
    }
  }
  outing.duree ??= 45;
  // Anciens types de palanquée PA / BAP : désormais déduits de la composition.
  (outing.pals || []).forEach((group) => {
    if (group.t !== 'ENS') group.t = 'PE';
  });
}

migrateState();

/* =========================================================================
 * Accès aux données
 * ========================================================================= */

/**
 * @param {?string} id
 * @returns {Diver|undefined}
 */
const findDiver = (id) => state.divers.find((diver) => diver.id == id);

/** @returns {Outing|undefined} la plongée affichée */
const currentOuting = () => state.sorties.find((outing) => outing.id == state.cur);

/**
 * @param {Outing} outing
 * @param {string} groupId
 * @returns {Group|undefined}
 */
const findGroup = (outing, groupId) => outing.pals.find((group) => group.id == groupId);

/**
 * « Prénom Nom », ou « ? » si le plongeur n'existe plus.
 * @param {?Diver} diver
 */
const displayName = (diver) => (diver ? `${diver.prenom} ${diver.nom}` : '?');

/* =========================================================================
 * État de l'interface (non enregistré)
 * ========================================================================= */

/** Écran affiché : 'plongeurs' | 'sortie' | 'palanquees' | 'fiche'. */
let currentScreen = state.divers.length ? 'sortie' : 'plongeurs';

/** Plongeur sélectionné au toucher sur l'écran Palanquées (en attente d'une palanquée de destination). */
let selectedDiverId = null;

/** Texte de recherche des listes de plongeurs. */
let searchQuery = '';

/** Filtre par niveau de la liste des plongeurs ('' : tous). */
let levelFilter = '';
