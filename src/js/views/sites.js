// @ts-check
/**
 * Palanké — sites de plongée favoris : choix en un geste sur l'écran Sortie, liste dans les Paramètres.
 *
 * Un site favori garde le nom du site, sa profondeur max et le bateau / lieu (`state.sites`, voir FavoriteSite
 * dans js/data.js). Le toucher remplit ces champs de la sortie ; la profondeur est reportée sur les palanquées
 * comme si elle avait été saisie (voir setReferenceValue dans js/views/outing.js).
 */

/**
 * Site favori dont le nom est celui de la sortie (sans tenir compte des accents ni des majuscules).
 * @param {string} siteName
 * @returns {FavoriteSite|undefined}
 */
const findFavoriteSite = (siteName) => state.sites.find((site) => simplifiedText(site.nom) === simplifiedText(siteName));

/**
 * Description d'un site favori : « Épave du Donator · 40 m · Le Mérou II ».
 * @param {FavoriteSite} site
 */
const favoriteSiteDescription = (site) => [site.nom, site.prof !== '' ? `${site.prof} m` : '', site.bateau].filter(Boolean).join(' · ');

/**
 * Sites favoris sur l'écran Sortie : un bouton par site (le site de la sortie en évidence), puis
 * « ☆ Ajouter aux favoris » ou « ★ Retirer des favoris » pour le site de la sortie.
 * @param {Outing} outing
 * @returns {?SafeHtml} null s'il n'y a rien à afficher
 */
function renderFavoriteSites(outing) {
  const current = outing.site.trim() ? findFavoriteSite(outing.site) : undefined;
  const buttons = state.sites.map(
    (site) =>
      html`<button type="button" data-favorite-site="${site.id}" class="${site === current ? 'active' : ''}" title="${favoriteSiteDescription(site)}">${site.nom}${site.prof !== '' && html` <small>${site.prof} m</small>`}</button>`,
  );
  let toggle = null;
  if (current) toggle = html`<button type="button" class="favorite-toggle" data-action="toggle-favorite-site">★ Retirer des favoris</button>`;
  else if (outing.site.trim()) toggle = html`<button type="button" class="favorite-toggle" data-action="toggle-favorite-site">☆ Ajouter « ${outing.site.trim()} » aux favoris</button>`;
  if (!buttons.length && !toggle) return null;
  // En tête du formulaire : sur téléphone, c'est la première chose qu'on voit en créant une sortie.
  return html`<div class="favorite-sites-block"><label>Sites favoris</label><div class="favorite-sites">${buttons}${toggle}</div></div>`;
}

/**
 * Remplit la sortie avec un site favori : nom, profondeur max (reportée sur les palanquées), bateau / lieu
 * (s'il est renseigné dans le favori).
 * @param {Outing} outing
 * @param {string} siteId
 */
function applyFavoriteSite(outing, siteId) {
  const site = state.sites.find((other) => other.id === siteId);
  if (!site) return;
  outing.site = site.nom;
  if (site.prof !== '') setReferenceValue(outing, 'prof', site.prof);
  if (site.bateau) outing.bateau = site.bateau;
}

/**
 * Ajoute le site de la sortie aux favoris (avec sa profondeur et son bateau), ou l'en retire s'il y est.
 * @param {Outing} outing
 */
function toggleFavoriteSite(outing) {
  const current = findFavoriteSite(outing.site);
  if (current) {
    state.sites = state.sites.filter((site) => site !== current);
    return;
  }
  if (!outing.site.trim()) return;
  state.sites.push({ id: newId(), nom: outing.site.trim(), prof: outing.prof, bateau: outing.bateau.trim() });
  state.sites.sort((a, b) => a.nom.localeCompare(b.nom));
}

/**
 * Liste des sites favoris dans les Paramètres, avec « Retirer » pour chacun.
 * @returns {SafeHtml}
 */
function renderFavoriteSitesSettings() {
  const rows = state.sites.map(
    (site) =>
      html`<div class="list-row"><span class="name">${site.nom}</span><small>${[site.prof !== '' ? `${site.prof} m` : '', site.bateau].filter(Boolean).join(' · ')}</small><span class="spacer"></span><button data-action="delete-favorite-site" data-site-id="${site.id}">Retirer</button></div>`,
  );
  const help = html`<small class="setting-help">Pour ajouter un site : écran Sortie, saisissez le site (et sa profondeur, son bateau), puis « ☆ Ajouter aux favoris ».</small>`;
  return html`<div class="panel settings"><h3>Sites favoris <small>(${state.sites.length})</small></h3>${rows.length > 0 && html`<div class="list">${rows}</div>`}${help}</div>`;
}

/**
 * Retire un site des favoris (Paramètres).
 * @param {string} siteId
 */
function deleteFavoriteSite(siteId) {
  state.sites = state.sites.filter((site) => site.id !== siteId);
}
