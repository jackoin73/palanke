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
 * Affiche un autre écran (la sélection et la recherche sont réinitialisées).
 * @param {keyof SCREENS} screen
 */
function showScreen(screen) {
  currentScreen = screen;
  selectedDiverId = null;
  searchQuery = '';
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
  render();
});

render();
if (startupWarning) showMessage(startupWarning);
}

/* =========================================================================
 * Démarrage
 * ========================================================================= */

// Version de test : numéro affiché dans l'encart « VERSION DE TEST » (voir html.dev::after dans app.css).
if (ENVIRONMENT === 'dev') document.documentElement.dataset.version = appVersion();

// Hors-ligne : le service worker n'est disponible que sur un site sûr (https, ou localhost), pas en file://.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');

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
  render();
});

render();
if (startupWarning) showMessage(startupWarning);
