// @ts-check
/**
 * Palanké — gestion des clics et des saisies.
 *
 * Toute l'interface est redessinée à chaque modification (render()), donc les écouteurs sont posés
 * une seule fois sur le document et retrouvent l'élément concerné grâce à ses attributs data-* :
 *  - data-action="…"         : bouton ou zone cliquable (voir CLICK_ACTIONS) ;
 *  - data-screen, data-level, data-activity… : boutons de choix (voir handleChoiceClick) ;
 *  - data-diver-field, data-outing-field, data-group-field, data-setting, data-setting-field : champs de saisie.
 */

/** Ce qu'il faut faire après une action. */
const AFTER = {
  /** Enregistrer puis redessiner. */
  SAVE: 'save',
  /** Redessiner seulement (état d'interface, non enregistré). */
  RENDER: 'render',
  /** Rien (action annulée, ou qui gère elle-même l'affichage). */
  NOTHING: 'nothing',
};

/**
 * Actions des éléments `data-action`. Chacune reçoit le contexte du clic et renvoie une valeur de AFTER
 * (ou une promesse de cette valeur, pour les actions qui demandent confirmation).
 * @type {Object<string, (ctx: {outing?: Outing, group?: Group, data: DOMStringMap}) => (string|Promise<string>)>}
 */
const CLICK_ACTIONS = {
  // Menu (js/menu.js) et paramètres (js/views/settings.js)
  'open-menu': () => {
    openActionMenu();
    return AFTER.NOTHING;
  },
  'open-settings': () => {
    showScreen('parametres');
    return AFTER.NOTHING;
  },
  'erase-all-data': async () => ((await eraseAllData()) ? AFTER.SAVE : AFTER.NOTHING),

  // Fichier des plongeurs
  'edit-diver': ({ data }) => {
    openDiverEditor(data.diverId);
    return AFTER.NOTHING;
  },
  'close-editor': () => {
    closeDiverEditor();
    return AFTER.NOTHING;
  },
  'save-diver': () => (saveEditedDiver() ? AFTER.SAVE : AFTER.NOTHING),
  'delete-diver': async () => ((await deleteEditedDiver()) ? AFTER.SAVE : AFTER.NOTHING),
  export: () => {
    exportBackup();
    return AFTER.NOTHING;
  },
  'open-import': () => {
    $('#import-file').click();
    return AFTER.NOTHING;
  },
  'load-demo': () => {
    loadDemoData(); // enregistre et redessine elle-même (après confirmation s'il reste des sorties)
    return AFTER.NOTHING;
  },
  'delete-all-divers': async () => ((await deleteAllDivers()) ? AFTER.SAVE : AFTER.NOTHING),

  // Sorties
  'share-outing': ({ outing }) => {
    shareOuting(outing);
    return AFTER.NOTHING;
  },
  'toggle-outing-history': () => {
    outingHistoryOpenedOn = isOutingHistoryShown() ? null : state.cur;
    return AFTER.RENDER;
  },
  'toggle-outing-form': ({ outing }) => {
    outingFormChoice = { outingId: outing.id, isOpen: !isOutingFormShown(outing) };
    return AFTER.RENDER;
  },
  'toggle-favorite-site': ({ outing }) => {
    keepOutingFormAsShown(outing);
    toggleFavoriteSite(outing);
    return AFTER.SAVE;
  },
  'delete-favorite-site': ({ data }) => {
    deleteFavoriteSite(data.siteId);
    return AFTER.SAVE;
  },
  'mark-all-present': async ({ outing }) => ((await markAllPresent(outing)) ? AFTER.SAVE : AFTER.NOTHING),
  'mark-all-absent': async ({ outing }) => ((await markAllAbsent(outing)) ? AFTER.SAVE : AFTER.NOTHING),
  'new-outing': () => {
    createOuting();
    return AFTER.SAVE;
  },
  'next-dive': ({ outing }) => {
    createNextDive(outing);
    return AFTER.SAVE;
  },
  'delete-outing': async ({ outing }) => ((await deleteOuting(outing)) ? AFTER.SAVE : AFTER.NOTHING),
  'delete-all-outings': async () => ((await deleteAllOutings()) ? AFTER.SAVE : AFTER.NOTHING),
  generate: async ({ outing }) => {
    if (!(await regenerateGroups(outing))) return AFTER.NOTHING;
    currentScreen = 'palanquees';
    selectedDiverId = null;
    return AFTER.SAVE;
  },

  // Palanquées
  'complete-groups': ({ outing }) => {
    outing.pals = completeGroups(outing);
    selectedDiverId = null;
    return AFTER.SAVE;
  },
  'add-group': ({ outing }) => {
    addEmptyGroup(outing);
    return AFTER.SAVE;
  },
  'delete-group': async ({ outing, group }) => ((await deleteGroup(outing, group)) ? AFTER.SAVE : AFTER.NOTHING),
  'delete-all-groups': async ({ outing }) => ((await deleteAllGroups(outing)) ? AFTER.SAVE : AFTER.NOTHING),
  'unplace-all': async ({ outing }) => ((await unplaceAllDivers(outing)) ? AFTER.SAVE : AFTER.NOTHING),
  'select-diver': ({ data }) => {
    selectedDiverId = selectedDiverId == data.diverId ? null : data.diverId;
    return AFTER.RENDER;
  },
  'make-leader': ({ group, data }) => {
    makeLeader(group, data.diverId);
    selectedDiverId = null;
    return AFTER.SAVE;
  },
  'drop-in-group': ({ outing, group }) => {
    if (!selectedDiverId) return AFTER.NOTHING;
    moveDiverToGroup(outing, group, selectedDiverId);
    selectedDiverId = null;
    return AFTER.SAVE;
  },
  'drop-in-pool': ({ outing }) => {
    if (!selectedDiverId) return AFTER.NOTHING;
    removeFromGroups(outing, selectedDiverId);
    selectedDiverId = null;
    return AFTER.SAVE;
  },
  'toggle-group-plan': ({ group }) => {
    groupPlanChoices.set(group.id, !isGroupPlanShown(group));
    return AFTER.RENDER;
  },
  'open-group-remark': ({ group }) => {
    openGroupRemark(group);
    return AFTER.NOTHING;
  },
  'set-time': ({ group, data }) => {
    group[data.timeField] = currentTime();
    return AFTER.SAVE;
  },

  // Fiche de sécurité : PDF dessiné par l'appli (js/sheet-pdf.js), ou impression par le navigateur (menu).
  pdf: ({ outing }) => {
    exportSafetySheetPdf(outing);
    return AFTER.NOTHING;
  },
  'blank-pdf': () => {
    exportBlankSafetySheetPdf();
    return AFTER.NOTHING;
  },
  print: () => {
    window.print();
    return AFTER.NOTHING;
  },
};

/**
 * Boutons de choix (rangées de boutons). Renvoie une valeur de AFTER, ou undefined si l'élément
 * n'est pas un bouton de choix.
 */
function handleChoiceClick(data, outing, element) {
  // Navigation et fiche d'édition : rien à enregistrer tant que la fiche n'est pas validée.
  if (data.screen) {
    showScreen(data.screen);
    return AFTER.NOTHING;
  }
  if (data.level) {
    setEditedLevel(data.level);
    return AFTER.NOTHING;
  }
  if ('teaching' in data) {
    setEditedTeaching(data.teaching);
    return AFTER.NOTHING;
  }
  if ('training' in data) {
    setEditedTraining(data.training);
    return AFTER.NOTHING;
  }
  if (data.sheetOrientation) {
    state.sheetOrientation = data.sheetOrientation;
    return AFTER.SAVE;
  }
  if ('settingChoice' in data) {
    setSettingChoice(data.settingName, data.settingChoice);
    return AFTER.SAVE;
  }
  if ('participantFilter' in data) {
    participantFilter = data.participantFilter;
    return AFTER.RENDER;
  }
  if ('levelFilter' in data) {
    levelFilter = data.levelFilter;
    return AFTER.RENDER;
  }

  // Choix enregistrés dans la sortie.
  if (data.outingId) {
    state.cur = data.outingId;
    selectedDiverId = null;
    return AFTER.SAVE;
  }
  if (data.favoriteSite) {
    keepOutingFormAsShown(outing);
    applyFavoriteSite(outing, data.favoriteSite);
    return AFTER.SAVE;
  }
  if (data.director) {
    keepOutingFormAsShown(outing);
    outing.dp = data.director;
    return AFTER.SAVE;
  }
  if (data.directorMode) {
    setDirectorMode(outing, data.directorMode);
    return AFTER.SAVE;
  }
  if ('activity' in data) {
    setParticipation(outing, data.diverId, data.activity);
    return AFTER.SAVE;
  }
  if (data.groupType) {
    findGroup(outing, element.closest('[data-group-id]').dataset.groupId).t = data.groupType;
    return AFTER.SAVE;
  }
  return undefined;
}

/** Applique la suite d'une action (attend la réponse si l'action a demandé confirmation). */
function after(result) {
  if (result instanceof Promise) {
    result.then(after);
    return;
  }
  if (result === AFTER.SAVE) saveState();
  if (result === AFTER.SAVE || result === AFTER.RENDER) render();
}

document.addEventListener('click', (event) => {
  if (ignoreNextClick) return; // clic émis par le navigateur juste après un glisser-déposer
  const target = /** @type {Element} */ (event.target);
  const element = /** @type {?HTMLElement} */ (target.closest('button, [data-action]'));
  if (!element) return;
  const data = element.dataset;
  const outing = currentOuting();

  const choice = handleChoiceClick(data, outing, element);
  if (choice) return after(choice);

  // Un clic dans un champ ou une case à cocher d'une zone cliquable (carte de palanquée) n'est pas un clic sur la zone.
  const clickedInField = target.closest('input, label') && !target.closest('button');
  if (element.matches('input, label') || clickedInField) return;

  const action = CLICK_ACTIONS[data.action];
  if (!action) return;
  const groupElement = /** @type {?HTMLElement} */ (element.closest('[data-group-id]'));
  const group = groupElement && outing ? findGroup(outing, groupElement.dataset.groupId) : undefined;
  after(action({ outing, group, data }));
});

document.addEventListener('change', (event) => {
  const field = /** @type {HTMLInputElement} */ (event.target);
  const data = field.dataset;
  const outing = currentOuting();
  const value = field.type === 'checkbox' ? field.checked : field.value;

  if (field.id === 'import-file') {
    const file = field.files[0];
    field.value = ''; // pour pouvoir choisir à nouveau le même fichier
    if (file) importFile(file);
    return;
  }

  // Fiche d'édition : modifie la copie, sans redessiner (la saisie continue). Fiche déjà fermée (Échap
  // pendant une saisie : le champ retiré envoie encore sa valeur) : la saisie est abandonnée.
  if (data.diverField || data.extra) {
    if (!editedDiver) return;
    if (data.extra) return toggleEditedExtra(data.extra, field.checked);
    editedDiver[data.diverField] = value;
    return;
  }

  /** Message si la valeur saisie est refusée (nombre trop grand) : l'ancienne valeur revient à l'écran. */
  let refusal = null;
  if (data.setting) {
    state[data.setting] = field.value;
  } else if (data.settingField) {
    refusal = setSettingField(/** @type {'prof'|'duree'} */ (data.settingField), field.value);
  } else if (data.outingField) {
    keepOutingFormAsShown(outing);
    refusal = setOutingField(outing, data.outingField, field.value);
  } else if (data.groupField) {
    const group = findGroup(outing, /** @type {HTMLElement} */ (field.closest('[data-group-id]')).dataset.groupId);
    if (['pp', 'dp'].includes(data.groupField)) keepGroupPlanAsShown(group);
    refusal = setGroupField(group, data.groupField, value);
  } else {
    return;
  }
  after(AFTER.SAVE);
  if (refusal) showMessage(refusal);
});

// Recherche : filtre en direct, en gardant le curseur dans le champ redessiné.
document.addEventListener('input', (event) => {
  const field = /** @type {HTMLInputElement} */ (event.target);
  if (field.id !== 'search') return;
  searchQuery = field.value;
  render();
  const search = /** @type {HTMLInputElement} */ ($('#search'));
  search.focus();
  search.setSelectionRange(searchQuery.length, searchQuery.length);
});

// Menu et fiche d'un plongeur : Échap les ferme (comme « Fermer » et « Annuler » ; une boîte de dialogue
// ouverte par-dessus intercepte Échap avant, voir js/dialog.js).
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (isActionMenuOpen()) closeActionMenu();
  else if (editedDiver) closeDiverEditor();
});
