/**
 * Palanké — point d'entrée : affichage des écrans et démarrage (fichiers : voir js/backup.js).
 * Chargé en dernier (voir index.html) : toutes les autres fonctions sont déjà définies.
 */

/** Fonction d'affichage de chaque écran (clé = attribut data-screen des onglets). */
const SCREENS = {
  plongeurs: renderDiversScreen,
  sortie: renderOutingScreen,
  palanquees: renderGroupsScreen,
  fiche: renderSheetScreen,
};

/** Redessine l'écran courant et sa barre d'actions (masquée si l'écran n'en a pas). */
function render() {
  document.querySelectorAll('nav button').forEach((button) => button.classList.toggle('active', button.dataset.screen === currentScreen));
  const { content, actions } = SCREENS[currentScreen]();
  $('main').innerHTML = content;
  const actionBar = $('.action-bar');
  actionBar.hidden = !actions;
  actionBar.innerHTML = actions || '';
}

/**
 * Sélecteur qui retrouve, après un redessin, l'élément qui a le focus (bouton, case…) d'après ses attributs
 * data-* et sa palanquée. null s'il n'est pas dans l'écran ou n'a aucun attribut data-*.
 * @returns {?string}
 */
function focusedElementSelector() {
  const element = document.activeElement;
  const area = element?.closest('main, .action-bar');
  const attributes = element?.getAttributeNames().filter((name) => name.startsWith('data-')) ?? [];
  if (!area || !attributes.length) return null;
  const own = element.localName + attributes.map((name) => `[${name}="${CSS.escape(element.getAttribute(name))}"]`).join('');
  const group = element.parentElement.closest('[data-group-id]');
  const inGroup = group ? `[data-group-id="${CSS.escape(group.dataset.groupId)}"] ` : '';
  return `${area.matches('main') ? 'main' : '.action-bar'} ${inGroup}${own}`;
}

/**
 * Redessine sans faire perdre le focus clavier : pour les redessins qui ne suivent pas une action
 * (minuterie des alertes de retard, modification faite dans un autre onglet).
 */
function renderKeepingFocus() {
  const selector = focusedElementSelector();
  render();
  if (selector) document.querySelector(selector)?.focus({ preventScroll: true });
}

/**
 * Affiche un autre écran (la sélection et la recherche sont réinitialisées).
 * @param {keyof SCREENS} screen
 */
function showScreen(screen) {
  currentScreen = screen;
  selectedDiverId = null;
  searchQuery = '';
  outingHistoryOpenedOn = null;
  render();
}

/* =========================================================================
 * Démarrage
 * ========================================================================= */

// Version de test : numéro affiché dans l'encart « VERSION DE TEST » (voir html.dev::after dans app.css).
if (ENVIRONMENT === 'dev') document.documentElement.dataset.version = appVersion();

/**
 * Hors-ligne : le service worker (sw.js) sert l'appli depuis son cache. Il n'est disponible que sur un site
 * sûr (https, ou localhost), pas en file://.
 * Quand une nouvelle version vient de s'installer, l'appli se recharge pour l'utiliser (sauf si une boîte de
 * dialogue ou la fiche d'un plongeur est ouverte : elle sera utilisée à la prochaine ouverture).
 */
function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  // Mise à jour : la page est déjà servie par le sw.js de cette version de l'appli. (Sinon : première
  // installation, ou page servie par celui de la production, dont le dossier contient celui de la version de test.)
  const isUpdate = navigator.serviceWorker.controller?.scriptURL === new URL('sw.js', location.href).href;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (isUpdate && !$('.dialog-backdrop, .modal')) location.reload();
  });
  navigator.serviceWorker.register('sw.js');
}
registerServiceWorker();

/**
 * Palanké ouvert dans un autre onglet ou une autre fenêtre : ses modifications enregistrées sont reprises ici,
 * pour qu'un onglet resté ouvert n'écrase pas les données plus récentes de l'autre au prochain enregistrement.
 */
addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY || event.newValue == null) return;
  try {
    state = cleanAppState(JSON.parse(event.newValue));
  } catch {
    return; // données illisibles : on garde celles de cet onglet
  }
  renderKeepingFocus();
});

/* =========================================================================
 * Alertes de retard
 * ========================================================================= */

/** Intervalle de mise à jour des alertes de retard (ms). */
const OVERDUE_REFRESH_INTERVAL = 30_000;

/**
 * L'alerte « Sortie prévue dépassée » dépend de l'heure (voir checkOverdue dans js/rules.js) : l'écran
 * Palanquées est redessiné régulièrement tant qu'une palanquée est à l'eau, pour que le DP la voie sans
 * toucher l'écran. Pas pendant une saisie, un glisser-déposer ou une boîte de dialogue, pour ne pas le gêner.
 */
function refreshOverdueAlerts() {
  if (currentScreen !== 'palanquees' || document.hidden) return;
  const hasGroupUnderwater = currentOuting()?.pals.some((group) => group.hi && !group.hs);
  const isBusy = drag || $('.dialog-backdrop, .modal') || document.activeElement?.matches('input, textarea');
  if (hasGroupUnderwater && !isBusy) renderKeepingFocus();
}
setInterval(refreshOverdueAlerts, OVERDUE_REFRESH_INTERVAL);
// Téléphone rallumé, ou retour sur l'onglet : alertes à jour tout de suite.
document.addEventListener('visibilitychange', refreshOverdueAlerts);

render();
if (startupWarning) showMessage(startupWarning);
