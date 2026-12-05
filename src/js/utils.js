/**
 * Palanké — petits utilitaires génériques (DOM, texte, dates, identifiants).
 * Aucun lien avec la plongée ni avec l'état de l'application.
 */

/**
 * Premier élément de la page correspondant au sélecteur CSS.
 * @param {string} selector
 * @returns {?HTMLElement}
 */
const $ = (selector) => document.querySelector(selector);

/**
 * Échappe un texte pour l'insérer sans risque dans du HTML.
 * @param {*} value  texte, nombre, null ou undefined (→ '')
 * @returns {string}
 */
function escapeHtml(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  return String(value ?? '').replace(/[&<>"]/g, (char) => entities[char]);
}

/** Identifiant court et aléatoire (7 caractères), suffisant pour un fichier de club. */
const newId = () => Math.random().toString(36).slice(2, 9);

/**
 * Texte simplifié pour comparer ou rechercher : minuscules, sans accents ni espaces superflus.
 * Ex. « Hélène  ANDRÉ » → « helene andre ».
 * @param {*} text
 * @returns {string}
 */
function simplifiedText(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // accents détachés par normalize('NFD')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Texte utilisable dans un nom de fichier : sans accents, lettres et chiffres séparés par des tirets,
 * en minuscules. Ex. « Épave du Donator » → « epave-du-donator ».
 * @param {*} text
 * @returns {string}
 */
function fileNamePart(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // accents détachés par normalize('NFD')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

/**
 * Date du jour au format AAAA-MM-JJ, dans le fuseau horaire local.
 * @returns {string}
 */
function todayIso() {
  const localTime = Date.now() - new Date().getTimezoneOffset() * 60_000;
  return new Date(localTime).toISOString().slice(0, 10);
}

/**
 * Convertit une date AAAA-MM-JJ en JJ/MM/AAAA pour l'affichage.
 * @param {string} isoDate
 * @returns {string} '' si la date est vide
 */
const formatDate = (isoDate) => (isoDate ? isoDate.split('-').reverse().join('/') : '');

/**
 * Heure actuelle au format HH:MM.
 * @returns {string}
 */
function currentTime() {
  const now = new Date();
  return String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
}

/**
 * Copie profonde d'un objet de données (sans fonctions ni dates).
 * @template T
 * @param {T} data
 * @returns {T}
 */
const deepCopy = (data) => JSON.parse(JSON.stringify(data));

/**
 * Rangée de boutons à choix unique (remplace les listes déroulantes, plus pratiques au doigt).
 * Chaque bouton porte l'attribut `attribute="clé"` : c'est lui que lit le gestionnaire de clics.
 *
 * @param {Object<string, string>} options  clé (échappée ici) → libellé (HTML : à échapper par l'appelant)
 * @param {?string} selected                clé du bouton actif (undefined/null valent '')
 * @param {string} attribute                nom de l'attribut data-* porté par chaque bouton
 * @param {(key: string) => boolean} [isDisabled]  boutons grisés
 * @param {string} [extraAttributes]        attributs HTML ajoutés à chaque bouton
 * @returns {string} HTML
 */
function segmentedButtons(options, selected, attribute, isDisabled = () => false, extraAttributes = '') {
  const buttons = Object.entries(options).map(([key, label]) => {
    const active = key == (selected ?? '') ? 'active' : '';
    const disabled = isDisabled(key) ? 'disabled' : '';
    return `<button type="button" ${extraAttributes} ${attribute}="${escapeHtml(key)}" class="${active}" ${disabled}>${label}</button>`;
  });
  return `<div class="segmented">${buttons.join('')}</div>`;
}
