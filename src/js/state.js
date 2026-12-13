// @ts-check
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
 * @property {Settings} reglages   Paramètres du DP (voir js/data.js et l'écran Paramètres).
 * @property {FavoriteSite[]} sites Sites de plongée favoris (voir js/views/sites.js).
 */

/** Clé où est gardée une copie des données enregistrées devenues illisibles (pour ne pas les perdre). */
const UNREADABLE_DATA_KEY = STORAGE_KEY + '-illisible';

/** Message à afficher au démarrage (données illisibles, stockage indisponible), '' sinon. Voir js/app.js. */
let startupWarning = '';

/** @returns {AppState} données vides (premier lancement) */
const emptyState = () => ({ club: '', divers: [], sorties: [], cur: null, reglages: defaultSettings(), sites: [] });

/**
 * Lit les données enregistrées dans le navigateur, vérifiées et mises à niveau (voir js/data.js).
 * Si elles sont illisibles, l'appli démarre vide plutôt que de rester bloquée, et une copie
 * des données est gardée sous UNREADABLE_DATA_KEY (elles ne sont jamais effacées sans copie).
 * @returns {AppState}
 */
function loadState() {
  let stored;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    startupWarning = "Ce navigateur ne permet pas d'enregistrer les données (navigation privée ?) : elles seront perdues en fermant la page. Pensez à « Sauvegarder » dans un fichier (onglet Plongeurs).";
    return emptyState();
  }
  if (stored == null) return emptyState();
  try {
    return cleanAppState(JSON.parse(stored));
  } catch {
    try {
      localStorage.setItem(UNREADABLE_DATA_KEY, stored);
    } catch {
      // pas de place pour la copie : les données d'origine restent en place jusqu'au prochain enregistrement
    }
    startupWarning = 'Les données enregistrées dans ce navigateur sont illisibles : Palanké démarre sans données. Restaurez votre dernière sauvegarde (onglet Plongeurs → Restaurer).';
    return emptyState();
  }
}

/** @type {AppState} */
let state = loadState();

/** Vrai après un échec d'enregistrement (le message n'est affiché qu'une fois, jusqu'au prochain succès). */
let lastSaveFailed = false;

/**
 * Enregistre l'état dans le navigateur. À appeler après chaque modification.
 * En cas d'échec (mémoire pleine, enregistrement bloqué), le DP est prévenu au lieu de croire ses données à l'abri.
 */
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    lastSaveFailed = false;
  } catch {
    if (!lastSaveFailed) {
      showMessage("Attention : les modifications n'ont pas pu être enregistrées dans ce navigateur (mémoire pleine ou enregistrement bloqué). Pensez à « Sauvegarder » dans un fichier (onglet Plongeurs).");
    }
    lastSaveFailed = true;
  }
}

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

/** @returns {Settings} paramètres du DP (utilisés aussi par js/rules.js) */
const currentSettings = () => state.reglages;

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

/**
 * Liste de toutes les sorties (au-delà des onglets des plus récentes) : identifiant de la sortie affichée
 * quand elle a été ouverte, null si elle est fermée. Elle se referme donc d'elle-même dès que la sortie
 * affichée change (choix dans la liste, nouvelle sortie, plongée suivante, suppression, import).
 * @type {?string}
 */
let outingHistoryOpenedOn = null;

/**
 * Champs de la sortie sur téléphone (ailleurs ils sont toujours affichés) : choix fait avec « Modifier » /
 * « Fermer » pour une sortie donnée. Pour une autre sortie, ou sans choix, ils sont ouverts tant que
 * le site ou le DP manque (voir isOutingFormShown).
 * @type {?{outingId: string, isOpen: boolean}}
 */
let outingFormChoice = null;

/**
 * Paramètres prévus des palanquées sur téléphone (ailleurs ils sont toujours affichés) : choix fait avec
 * « Modifier » / « Fermer » (ou en les remplissant), par identifiant de palanquée. Sans choix, ils sont
 * ouverts tant que la profondeur ou la durée prévue manque (voir isGroupPlanShown).
 * @type {Map<string, boolean>}
 */
const groupPlanChoices = new Map();

/**
 * Palanquées dont le champ « Remarque » est ouvert alors qu'elles n'ont pas encore de remarque (bouton
 * « ✎ Remarque » touché). Une palanquée qui a une remarque affiche toujours son champ.
 * @type {Set<string>}
 */
const openedRemarkGroupIds = new Set();

/** Filtre de la liste des participants : '' (tous), 'present' ou 'absent'. */
let participantFilter = '';

/** Texte de recherche des listes de plongeurs. */
let searchQuery = '';

/** Filtre par niveau de la liste des plongeurs ('' : tous). */
let levelFilter = '';
