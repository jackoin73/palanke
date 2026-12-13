// @ts-check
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
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, (char) => entities[char]);
}

/**
 * Morceau de HTML sûr : écrit dans le code ou produit par html`…` (donc déjà échappé).
 * Inséré dans un autre html`…`, il est gardé tel quel au lieu d'être échappé une seconde fois.
 * Se convertit en texte tout seul : `element.innerHTML = html`…`` fonctionne directement.
 */
class SafeHtml {
  /** @param {string} text HTML déjà sûr */
  constructor(text) {
    this.text = text;
  }

  /** @returns {string} le HTML */
  toString() {
    return this.text;
  }
}

/**
 * Valeur insérée dans html`…`, convertie en HTML sûr :
 *  - SafeHtml (un autre html`…`) : gardé tel quel ;
 *  - tableau : chaque élément converti, puis mis bout à bout (pratique avec .map()) ;
 *  - null, undefined, false : rien (pratique pour `${condition && html`…`}`) ;
 *  - tout le reste (texte, nombre…) : échappé.
 * @param {*} value
 * @returns {string}
 */
function htmlValue(value) {
  if (value instanceof SafeHtml) return value.text;
  if (Array.isArray(value)) return value.map(htmlValue).join('');
  if (value === null || value === undefined || value === false) return '';
  return escapeHtml(value);
}

/**
 * Gabarit HTML qui échappe d'office les valeurs insérées : c'est ce qui empêche un nom de plongeur
 * comme `<img onerror=…>` (fichier piégé) d'exécuter du code. S'écrit comme un gabarit JavaScript
 * ordinaire, précédé de `html` :
 *
 *   html`<span class="name">${diver.nom}</span>`                  → le nom est échappé
 *   html`<div>${divers.map((d) => html`<b>${d.nom}</b>`)}</div>`  → morceaux imbriqués gardés tels quels
 *
 * Le texte écrit dans le gabarit lui-même (les balises) n'est pas échappé : il vient du code, pas des données.
 * @param {TemplateStringsArray} strings  parties fixes du gabarit
 * @param {...*} values                   valeurs insérées (voir htmlValue)
 * @returns {SafeHtml}
 */
function html(strings, ...values) {
  let result = strings[0];
  values.forEach((value, index) => {
    result += htmlValue(value) + strings[index + 1];
  });
  return new SafeHtml(result);
}

/**
 * Remplace le contenu d'un élément par un HTML construit avec html`…` (seul endroit qui touche innerHTML).
 * Un texte ordinaire passé par erreur est échappé : il s'affiche, balises comprises, sans jamais s'exécuter.
 * @param {Element} element
 * @param {?SafeHtml} content  null ou undefined : élément vidé
 */
function setHtml(element, content) {
  element.innerHTML = htmlValue(content);
}

/**
 * Déclare sûr un HTML écrit en dur dans le code (pour le passer à html`…` sans qu'il soit échappé).
 * Jamais avec une donnée saisie ou lue d'un fichier : utiliser html`…` à la place.
 * @param {string} text
 * @returns {SafeHtml}
 */
const trustedHtml = (text) => new SafeHtml(text);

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
 * @param {Object<string, *>} options       clé → libellé (texte, échappé ici ; ou morceau html`…`)
 * @param {?string} selected                clé du bouton actif (undefined/null valent '')
 * @param {string} attribute                nom de l'attribut data-* porté par chaque bouton (écrit dans le code)
 * @param {(key: string) => boolean} [isDisabled]  boutons grisés
 * @param {Object<string, string>} [extraAttributes]  attributs ajoutés à chaque bouton : nom (écrit dans le code) → valeur (échappée)
 * @returns {SafeHtml}
 */
function segmentedButtons(options, selected, attribute, isDisabled = () => false, extraAttributes = {}) {
  const extra = Object.entries(extraAttributes).map(([name, value]) => html` ${trustedHtml(name)}="${value}"`);
  const buttons = Object.entries(options).map(([key, label]) => {
    const active = key == (selected ?? '') ? 'active' : '';
    return html`<button type="button"${extra} ${trustedHtml(attribute)}="${key}" class="${active}"${isDisabled(key) && trustedHtml(' disabled')}>${label}</button>`;
  });
  return html`<div class="segmented">${buttons}</div>`;
}
