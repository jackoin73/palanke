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
 */
function renderFavoriteSites(outing) {
  const current = outing.site.trim() ? findFavoriteSite(outing.site) : undefined;
  const buttons = state.sites.map(
    (site) =>
      `<button type="button" data-favorite-site="${escapeHtml(site.id)}" class="${site === current ? 'active' : ''}" title="${escapeHtml(favoriteSiteDescription(site))}">` +
      `${escapeHtml(site.nom)}${site.prof !== '' ? ` <small>${escapeHtml(site.prof)} m</small>` : ''}</button>`,
  );
  let toggle = '';
  if (current) toggle = `<button type="button" class="favorite-toggle" data-action="toggle-favorite-site">★ Retirer des favoris</button>`;
  else if (outing.site.trim()) toggle = `<button type="button" class="favorite-toggle" data-action="toggle-favorite-site">☆ Ajouter « ${escapeHtml(outing.site.trim())} » aux favoris</button>`;
  if (!buttons.length && !toggle) return '';
  // En tête du formulaire : sur téléphone, c'est la première chose qu'on voit en créant une sortie.
  return `<div class="favorite-sites-block"><label>Sites favoris</label><div class="favorite-sites">${buttons.join('')}${toggle}</div></div>`;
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

/** Liste des sites favoris dans les Paramètres, avec « Retirer » pour chacun. */
function renderFavoriteSitesSettings() {
  const rows = state.sites.map(
    (site) =>
      `<div class="list-row"><span class="name">${escapeHtml(site.nom)}</span><small>${escapeHtml([site.prof !== '' ? `${site.prof} m` : '', site.bateau].filter(Boolean).join(' · '))}</small>` +
      `<span class="spacer"></span><button data-action="delete-favorite-site" data-site-id="${escapeHtml(site.id)}">Retirer</button></div>`,
  );
  const help = '<small class="setting-help">Pour ajouter un site : écran Sortie, saisissez le site (et sa profondeur, son bateau), puis « ☆ Ajouter aux favoris ».</small>';
  return `<div class="panel settings"><h3>Sites favoris <small>(${state.sites.length})</small></h3>${rows.length ? `<div class="list">${rows.join('')}</div>` : ''}${help}</div>`;
}

/**
 * Retire un site des favoris (Paramètres).
 * @param {string} siteId
 */
function deleteFavoriteSite(siteId) {
  state.sites = state.sites.filter((site) => site.id !== siteId);
}
