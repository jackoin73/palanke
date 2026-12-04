/**
 * Palanké — point d'entrée : affichage des écrans, sauvegarde / restauration, démarrage.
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
  render();
}

/* =========================================================================
 * Sauvegarde et restauration (fichier JSON)
 * ========================================================================= */

/** Télécharge toutes les données dans un fichier palanke-AAAA-MM-JJ.json. */
function exportBackup() {
  const file = new Blob([JSON.stringify(state)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = `palanke-${todayIso()}.json`;
  link.click();
}

/**
 * Remplace toutes les données par celles d'un fichier de sauvegarde, après confirmation.
 * @param {File} file
 */
function importBackup(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    let data;
    try {
      data = JSON.parse(reader.result);
      if (!data.divers) throw new Error('pas un fichier Palanké');
    } catch {
      showMessage("Ce fichier n'est pas une sauvegarde Palanké.");
      return;
    }
    if (await askConfirmation('Remplacer toutes les données (plongeurs et sorties) par celles de ce fichier ?', 'Remplacer')) {
      replaceState(data);
      currentScreen = 'sortie';
      render();
    }
  };
  reader.readAsText(file);
}

/** Charge le fichier d'exemple livré avec l'appli (29 plongeurs et une sortie). */
function loadDemoData() {
  fetch('examples/plongeurs-exemple.json')
    .then((response) => response.json())
    .then((data) => {
      replaceState(data);
      render();
    })
    .catch(() => showMessage("Fichier d'exemple introuvable : utilisez « Restaurer »."));
}

/* =========================================================================
 * Démarrage
 * ========================================================================= */

// Hors-ligne : le service worker n'est disponible qu'en https (pas en file://).
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');

render();
