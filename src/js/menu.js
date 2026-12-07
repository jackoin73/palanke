// @ts-check
/**
 * Palanké — menu d'actions, ouvert depuis le bouton « Menu » de la navigation, sur tous les écrans.
 *
 * Le menu propose les actions de l'écran affiché (y compris celles de la barre d'actions, et d'autres moins
 * courantes : tout supprimer…), puis les actions générales : paramètres, sauvegarde, restauration,
 * effacement de toutes les données. Ce n'est pas une liste déroulante : une feuille de grands boutons,
 * en bas de l'écran sur téléphone.
 *
 * Chaque entrée est un bouton `data-action` : le clic est traité par js/events.js comme ailleurs
 * (table CLICK_ACTIONS), après la fermeture du menu.
 */

/**
 * Une entrée du menu.
 * @typedef {Object} MenuItem
 * @property {string} action      clé de CLICK_ACTIONS (js/events.js)
 * @property {string} label
 * @property {boolean} [isDanger] action destructrice (en rouge ; elle demande confirmation)
 * @property {boolean} [isDisabled]
 */

/**
 * Actions propres à l'écran affiché.
 * @returns {{title: string, items: MenuItem[]}}
 */
function screenMenuItems() {
  const outing = currentOuting();
  if (currentScreen === 'plongeurs') {
    return {
      title: 'Plongeurs',
      items: [
        { action: 'edit-diver', label: '+ Nouveau plongeur' },
        ...(state.divers.length ? [] : [{ action: 'load-demo', label: "Données d'exemple" }]),
        { action: 'delete-all-divers', label: 'Supprimer tous les plongeurs', isDanger: true, isDisabled: !state.divers.length },
      ],
    };
  }
  if (currentScreen === 'sortie') {
    const present = outing ? Object.keys(outing.parts).length : 0;
    const outingItems = outing
      ? [
          { action: 'next-dive', label: 'Plongée suivante (même équipe)' },
          { action: 'share-outing', label: 'Partager la sortie (fichier)' },
          { action: 'mark-all-present', label: 'Tous présents', isDisabled: present === state.divers.length },
          { action: 'mark-all-absent', label: 'Tous absents', isDisabled: !present },
          { action: 'delete-outing', label: 'Supprimer cette sortie', isDanger: true },
        ]
      : [];
    return {
      title: 'Sortie',
      items: [
        { action: 'new-outing', label: '+ Nouvelle sortie' },
        { action: 'open-import', label: "Importer une sortie reçue d'un autre appareil" },
        ...outingItems,
        { action: 'delete-all-outings', label: 'Supprimer toutes les sorties', isDanger: true, isDisabled: !state.sorties.length },
      ],
    };
  }
  if (currentScreen === 'palanquees' && outing) {
    const hasGroups = outing.pals.length > 0;
    return {
      title: 'Palanquées',
      items: [
        { action: 'generate', label: hasGroups ? 'Regénérer les palanquées' : 'Générer les palanquées' },
        { action: 'add-group', label: '+ Palanquée' },
        { action: 'unplace-all', label: 'Remettre tout le monde « À placer »', isDisabled: !hasGroups },
        { action: 'delete-all-groups', label: 'Supprimer toutes les palanquées', isDanger: true, isDisabled: !hasGroups },
      ],
    };
  }
  if (currentScreen === 'fiche') {
    const outingItems = outing
      ? [
          { action: 'pdf', label: 'Imprimer / PDF (fichier PDF)' },
          { action: 'print', label: 'Imprimer avec le navigateur' },
        ]
      : [];
    // Fiche vierge : même sans sortie, pour qui veut la remplir à la main.
    return { title: 'Fiche de sécurité', items: [...outingItems, { action: 'blank-pdf', label: 'Fiche de sécurité vierge (PDF à remplir à la main)' }] };
  }
  return { title: '', items: [] };
}

/** Actions générales, sur tous les écrans. */
function generalMenuItems() {
  return [
    { action: 'open-settings', label: 'Paramètres' },
    { action: 'export', label: 'Sauvegarder dans un fichier' },
    { action: 'open-import', label: 'Restaurer une sauvegarde' },
    { action: 'erase-all-data', label: 'Effacer toutes les données', isDanger: true, isDisabled: !state.divers.length && !state.sorties.length },
  ];
}

/** Bouton d'une entrée du menu. */
function renderMenuItem({ action, label, isDanger, isDisabled }) {
  return `<button class="menu-item ${isDanger ? 'danger-text' : ''}" data-action="${action}" ${isDisabled ? 'disabled' : ''}>${escapeHtml(label)}</button>`;
}

/** Le menu est-il ouvert ? */
const isActionMenuOpen = () => !!$('.menu-backdrop');

/** Élément qui avait le focus avant l'ouverture du menu (rendu à la fermeture). */
let focusBeforeMenu = null;

/** Ouvre le menu d'actions de l'écran affiché. */
function openActionMenu() {
  if (isActionMenuOpen()) return;
  const { title, items } = screenMenuItems();
  const screenSection = items.length ? `<h3>${escapeHtml(title)}</h3>${items.map(renderMenuItem).join('')}` : '';
  const backdrop = document.createElement('div');
  // .dialog-backdrop : même fond que les boîtes de dialogue, et l'appli sait qu'une fenêtre est ouverte (isUserBusy).
  backdrop.className = 'dialog-backdrop menu-backdrop';
  backdrop.innerHTML =
    `<div class="action-menu" role="dialog" aria-modal="true" aria-label="Menu" tabindex="-1">` +
    `<div class="menu-body">${screenSection}<h3>Général</h3>${generalMenuItems().map(renderMenuItem).join('')}</div>` +
    `<button class="menu-close" data-menu-close>Fermer</button></div>`;

  // Toucher à côté du menu ou « Fermer » le ferme ; toucher une entrée le ferme puis fait l'action (js/events.js).
  backdrop.addEventListener('click', (event) => {
    const eventTarget = /** @type {Element} */ (event.target);
    if (eventTarget === backdrop || eventTarget.closest('[data-menu-close]')) {
      event.stopPropagation();
      closeActionMenu();
    } else if (eventTarget.closest('.menu-item:not(:disabled)')) {
      closeActionMenu({ restoreFocus: false });
    }
  });
  focusBeforeMenu = document.activeElement;
  document.body.append(backdrop);
  /** @type {HTMLElement} */ (backdrop.querySelector('.action-menu')).focus();
}

/**
 * Ferme le menu.
 * @param {{restoreFocus?: boolean}} [options] restoreFocus : rendre le focus à l'élément qui l'avait
 *   (pas quand une entrée a été choisie : l'action redessine l'écran ou ouvre sa propre fenêtre)
 */
function closeActionMenu({ restoreFocus = true } = {}) {
  $('.menu-backdrop')?.remove();
  if (restoreFocus) focusBeforeMenu?.focus?.();
  focusBeforeMenu = null;
}

/* =========================================================================
 * Actions proposées seulement dans le menu
 * ========================================================================= */

/**
 * Supprime tous les plongeurs du fichier, après confirmation : les sorties perdent leurs participants,
 * leurs palanquées et leur DP.
 * @returns {Promise<boolean>} false si l'utilisateur annule
 */
async function deleteAllDivers() {
  const question = `Supprimer les ${state.divers.length} plongeurs du fichier ? Ils seront aussi retirés de toutes les sorties et de leurs palanquées.`;
  if (!(await askConfirmation(question, 'Tout supprimer'))) return false;
  state.divers = [];
  state.sorties.forEach((outing) => {
    outing.parts = {};
    outing.dp = '';
    outing.pals.forEach((group) => {
      group.g = null;
      group.m = [];
    });
  });
  return true;
}

/**
 * Supprime toutes les sorties et leurs palanquées, après confirmation (le fichier des plongeurs est gardé).
 * @returns {Promise<boolean>} false si l'utilisateur annule
 */
async function deleteAllOutings() {
  const question = `Supprimer les ${state.sorties.length} sorties et leurs palanquées ? Le fichier des plongeurs est gardé.`;
  if (!(await askConfirmation(question, 'Tout supprimer'))) return false;
  state.sorties = [];
  state.cur = null;
  return true;
}

/**
 * Supprime toutes les palanquées de la sortie, après confirmation : tout le monde retourne « À placer ».
 * @returns {Promise<boolean>} false si l'utilisateur annule
 */
async function deleteAllGroups(outing) {
  const question = `Supprimer les ${outing.pals.length} palanquées de cette sortie ? Tous les plongeurs retournent dans « À placer ».`;
  if (!(await askConfirmation(question, 'Tout supprimer'))) return false;
  outing.pals = [];
  return true;
}

/**
 * Retire tous les plongeurs des palanquées, qui restent (vides) avec leurs paramètres, après confirmation.
 * @returns {Promise<boolean>} false si l'utilisateur annule
 */
async function unplaceAllDivers(outing) {
  if (!(await askConfirmation('Retirer tous les plongeurs des palanquées ? Les palanquées restent, vides.', 'Tout retirer'))) return false;
  outing.pals.forEach((group) => {
    group.g = null;
    group.m = [];
  });
  return true;
}

/**
 * Efface les plongeurs et les sorties, après confirmation (les paramètres et le club sont gardés).
 * @returns {Promise<boolean>} false si l'utilisateur annule
 */
async function eraseAllData() {
  const question =
    'Effacer toutes les données de ce navigateur (plongeurs, sorties et palanquées) ? Les paramètres sont gardés. ' +
    'Pensez à « Sauvegarder dans un fichier » avant : sans sauvegarde, rien ne pourra être récupéré.';
  if (!(await askConfirmation(question, 'Tout effacer'))) return false;
  state.divers = [];
  state.sorties = [];
  state.cur = null;
  return true;
}
