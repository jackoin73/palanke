/**
 * Palanké — état de l'application et stockage local.
 *
 * Toutes les données (plongeurs, sorties, palanquées) vivent dans l'objet `state`,
 * enregistré en JSON dans le localStorage du navigateur : rien ne quitte l'appareil.
 * Dépend de js/data.js (vérification et mise à niveau des données lues).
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

/**
 * Données de l'appli, lues dans le navigateur puis vérifiées et mises à niveau (voir js/data.js).
 * @type {AppState}
 */
let state = cleanAppState(JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') || { club: '', divers: [] });

/** Enregistre l'état dans le navigateur. À appeler après chaque modification. */
const saveState = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

/**
 * Remplace toutes les données (restauration d'une sauvegarde, données d'exemple), après vérification.
 * @param {*} data données lues dans un fichier
 * @throws {Error} si ce ne sont pas des données Palanké
 */
function replaceState(data) {
  state = cleanAppState(data);
  saveState();
}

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
