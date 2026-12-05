/**
 * Palanké — écran « Plongeurs » : liste du fichier du club et fiche d'édition d'un plongeur.
 *
 * Convention des écrans : chaque fonction render…Screen() renvoie
 * { content, actions } — le HTML de la zone principale et celui de la barre d'actions du bas.
 */

/* =========================================================================
 * Présentation d'un plongeur (partagée par tous les écrans)
 * ========================================================================= */

/** « E1 » à « E4 » pour un enseignant, '' sinon. */
const teacherLabel = (diver) => (aptitudes(diver).teacherLevel ? 'E' + aptitudes(diver).teacherLevel : '');

/**
 * Résumé des aptitudes pour la fiche de sécurité, ex. « PE-40 / PA-20 / PN / E2 ».
 * @param {Diver} diver
 */
function aptitudeSummary(diver) {
  const { pe, pa, teacherLevel, isGuide } = aptitudes(diver);
  const autonomy = pa ? ' / PA-' + pa : '';
  const nitrox = diver.nx ? ' / ' + diver.nx : '';
  const supervision = teacherLevel ? ' / E' + teacherLevel : isGuide ? ' / GP' : '';
  return `PE-${pe}${autonomy}${nitrox}${supervision}`;
}

/**
 * Étiquette(s) de niveau : « MF1 » seule pour un moniteur, sinon le niveau suivi éventuellement
 * de la qualification d'Initiateur (« N4 / GP » + « E2 Initiateur »).
 * @param {Diver} diver
 */
function levelBadge(diver) {
  if (isMonitorLevel(diver.enc)) return `<span class="badge dark">${escapeHtml(diver.enc)}</span>`;
  const teaching = diver.enc ? ` <span class="badge dark">${teacherLabel(diver)} ${TEACHING_LABELS[diver.enc]}</span>` : '';
  return `<span class="badge">${escapeHtml(LEVEL_LABELS[diver.niv])}</span>${teaching}`;
}

/**
 * Âge affiché à côté du plongeur selon les paramètres : « 15 ans » (mineurs seulement, par défaut),
 * l'âge de tous ceux dont on connaît la date de naissance, ou jamais.
 * @param {Diver} diver
 * @returns {string} '' si l'âge n'est pas affiché
 */
function ageTag(diver) {
  const age = ageAt(diver);
  const { age: shown } = currentSettings();
  if (age == null || shown === 'jamais' || (shown === 'mineurs' && age >= 18)) return '';
  return age + ' ans';
}

/**
 * Étiquettes complètes : niveau, qualifications, nitrox, âge, formation en cours (nitrox, âge et formation
 * selon les paramètres d'affichage).
 * @param {Diver} diver
 */
function diverTags(diver) {
  const settings = currentSettings();
  const trainings = [diver.form, diver.fnx && 'Nitrox'].filter(Boolean).join(', ');
  const nitrox = diver.nx === 'PNC' ? 'Nitrox conf.' : diver.nx ? 'Nitrox' : '';
  const details = [
    (diver.ext || []).join(' '),
    settings.nitrox ? nitrox : '',
    ageTag(diver),
    trainings && settings.formation ? '→ ' + trainings : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return levelBadge(diver) + (details ? ` <small>${escapeHtml(details)}</small>` : '');
}

/**
 * Le plongeur correspond-il à la recherche ? Prénom et nom dans n'importe quel ordre,
 * sans tenir compte des accents ni des majuscules (« andre camille » trouve Camille André).
 * @param {Diver} diver
 * @param {string} query
 */
const diverMatchesSearch = (diver, query) =>
  [`${diver.prenom} ${diver.nom}`, `${diver.nom} ${diver.prenom}`].some((name) => simplifiedText(name).includes(simplifiedText(query)));

/* =========================================================================
 * Liste des plongeurs
 * ========================================================================= */

/** Filtres de la liste : tous, chaque niveau affiché, Initiateurs E1 / E2. */
const LEVEL_FILTERS = { '': 'Tous', ...DISPLAY_LEVEL_LABELS, E1: 'E1', E2: 'E2' };

/** Le plongeur correspond-il à la recherche et au filtre de niveau ? */
function matchesDiverFilters(diver) {
  const matchesLevel = !levelFilter || displayLevel(diver) == levelFilter || teacherLabel(diver) == levelFilter;
  return diverMatchesSearch(diver, searchQuery) && matchesLevel;
}

/** Date de fin du certificat médical, en rouge s'il est expiré. */
function caciLabel(diver) {
  if (!diver.caci) return '<small>CACI ?</small>';
  const expiredStyle = diver.caci < todayIso() ? 'color:var(--error);font-weight:700' : '';
  return `<small style="${expiredStyle}">CACI ${escapeHtml(formatDate(diver.caci))}</small>`;
}

/** @returns {{content: string, actions: string}} */
function renderDiversScreen() {
  const divers = state.divers.filter(matchesDiverFilters).sort((a, b) => a.nom.localeCompare(b.nom));

  const rows = divers.map(
    (diver) =>
      `<div class="list-row" data-action="edit-diver" data-diver-id="${escapeHtml(diver.id)}" style="cursor:pointer">` +
      `<span class="name">${escapeHtml(diver.nom.toUpperCase())} ${escapeHtml(diver.prenom)}</span>${diverTags(diver)}` +
      `<span class="spacer"></span>${caciLabel(diver)}</div>`,
  );

  const content = `<h2>Plongeurs <small>(${state.divers.length})</small></h2><div class="row" style="margin-bottom:12px"><input id="search" placeholder="Rechercher un nom…" value="${escapeHtml(searchQuery)}" style="max-width:300px">${segmentedButtons(LEVEL_FILTERS, levelFilter, 'data-level-filter')}</div>
<div class="list">${rows.join('')}</div>${divers.length ? '' : '<p class="muted">Aucun plongeur.</p>'}`;

  const demoButton = state.divers.length ? '' : `<button data-action="load-demo">Données d'exemple</button>`;
  const actions =
    `<button class="primary" data-action="edit-diver">+ Nouveau plongeur</button><span class="spacer"></span>${demoButton}` +
    `<button data-action="export">Sauvegarder</button><button data-action="open-import">Restaurer</button>`;

  return { content, actions };
}

/* =========================================================================
 * Fiche d'édition d'un plongeur (fenêtre modale)
 * Les modifications portent sur une copie : rien n'est enregistré avant « Enregistrer ».
 * ========================================================================= */

/** Copie du plongeur en cours d'édition, avec `_new` pour une création ; null si la fiche est fermée. */
let editedDiver = null;

/**
 * Ouvre la fiche d'un plongeur existant, ou d'un nouveau plongeur si `diverId` est vide.
 * @param {string} [diverId]
 */
function openDiverEditor(diverId) {
  const blank = { id: newId(), nom: '', prenom: '', niv: 'N1', enc: '', ext: [], nx: '', form: '', fnx: false, dn: '', caci: '', tel: '' };
  editedDiver = deepCopy(findDiver(diverId) || blank);
  editedDiver._new = !diverId;
  renderDiverEditor();
  // Nouveau plongeur : on commence par son prénom. Sinon, le focus clavier entre dans la fiche.
  const start = editedDiver._new ? '[data-diver-field=prenom]' : '.diver-editor';
  $(`.modal ${start}`).focus({ preventScroll: true });
}

/** Ferme la fiche sans enregistrer. */
function closeDiverEditor() {
  editedDiver = null;
  $('.modal').remove();
}

/** Formations proposées : brevet suivant et qualifications complémentaires pas encore obtenues. */
function trainingOptions(diver) {
  const extras = (EXTRA_QUALIFICATIONS[diver.niv] || []).filter((code) => !diver.ext.includes(code));
  return [...NEXT_LEVEL[diver.niv], ...extras];
}

/**
 * (Re)dessine la fiche d'édition à partir de `editedDiver`. Les champs défilent entre le titre et les boutons
 * « Annuler / Enregistrer », toujours visibles ; sur téléphone, la fiche occupe tout l'écran.
 */
function renderDiverEditor() {
  const diver = editedDiver;
  let modal = $('.modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.className = 'modal';
    document.body.append(modal);
  }
  // Redessinée à chaque choix (niveau, nitrox…) : elle garde sa position de défilement.
  const scrollTop = modal.querySelector('.editor-body')?.scrollTop ?? 0;

  const extras = EXTRA_QUALIFICATIONS[diver.niv];
  const extrasField = extras
    ? `<label>Qualifications complémentaires</label><div>${extras
        .map((code) => `<label class="checkbox"><input type="checkbox" data-extra="${code}" ${diver.ext.includes(code) ? 'checked' : ''}>${code}</label>`)
        .join('')}</div>`
    : '';

  const canBeInitiator = diver.niv !== 'DEB' && diver.niv !== 'N1' && !isMonitorLevel(diver.enc);
  const teachingField = canBeInitiator
    ? `<label>Qualification d'enseignant</label>${segmentedButtons({ '': 'Aucune', INI: 'Initiateur' }, diver.enc, 'data-teaching')} <small>${diver.enc ? '→ ' + teacherLabel(diver) : ''}</small>`
    : '';

  const nitroxOptions = { '': 'Non', PN: 'PN (≤ 40 %)', PNC: 'PN-C confirmé' };
  const nitroxField =
    diver.niv !== 'DEB'
      ? `<label>Nitrox</label>${segmentedButtons(nitroxOptions, diver.nx, 'data-nitrox', (key) => !isNitroxAllowed(diver.niv, key))}`
      : '';

  const trainings = trainingOptions(diver);
  const trainingField = trainings.length
    ? `<label>En formation vers</label>${segmentedButtons({ '': 'Rien', ...Object.fromEntries(trainings.map((code) => [code, code])) }, diver.form, 'data-training')}`
    : '';

  const nitroxTrainingField = canTrainNitrox(diver)
    ? `<label class="checkbox"><input type="checkbox" data-diver-field="fnx" ${diver.fnx ? 'checked' : ''}>En formation ${diver.nx === 'PN' ? 'Nitrox confirmé' : 'Nitrox'}</label>`
    : '';

  const deleteButton = diver._new ? '' : `<button data-action="delete-diver" style="color:var(--error);border-color:var(--error)">Supprimer</button>`;

  modal.innerHTML = `<div class="panel diver-editor" role="dialog" aria-modal="true" aria-labelledby="editor-title" tabindex="-1"><h3 id="editor-title">${diver._new ? 'Nouveau plongeur' : escapeHtml(displayName(diver))}</h3>
<div class="editor-body"><div class="fields"><div><label>Prénom</label><input data-diver-field="prenom" value="${escapeHtml(diver.prenom)}"></div><div><label>Nom</label><input data-diver-field="nom" value="${escapeHtml(diver.nom)}"></div></div>
<label>Niveau</label>${segmentedButtons(DISPLAY_LEVEL_LABELS, displayLevel(diver), 'data-level')}
${extrasField}
${teachingField}
${nitroxField}
${trainingField}
${nitroxTrainingField}
<div class="fields"><div><label>CACI valide jusqu'au</label><input type="date" data-diver-field="caci" value="${escapeHtml(diver.caci)}"></div><div><label>Téléphone</label><input type="tel" data-diver-field="tel" value="${escapeHtml(diver.tel)}"></div></div>
<div class="fields"><div><label>Date de naissance</label><input type="date" data-diver-field="dn" value="${escapeHtml(diver.dn)}"></div></div></div>
<div class="row editor-actions">${deleteButton}<span class="spacer"></span><button data-action="close-editor">Annuler</button><button class="dark" data-action="save-diver">Enregistrer</button></div></div>`;
  modal.querySelector('.editor-body').scrollTop = scrollTop;
}

/**
 * Change le niveau affiché (N1…N5, MF1, MF2) en gardant le reste de la fiche cohérent :
 * un MF est au moins N4, et les qualifications, formations et nitrox impossibles sont retirés.
 * @param {string} levelKey clé de DISPLAY_LEVEL_LABELS
 */
function setEditedLevel(levelKey) {
  const diver = editedDiver;
  if (isMonitorLevel(levelKey)) {
    diver.enc = levelKey;
    if (!GUIDE_LEVELS.includes(diver.niv)) diver.niv = 'N4';
  } else {
    diver.niv = levelKey;
    if (isMonitorLevel(diver.enc)) diver.enc = '';
  }

  const allowedExtras = EXTRA_QUALIFICATIONS[diver.niv] || [];
  diver.ext = diver.ext.filter((code) => allowedExtras.includes(code));
  if (!isTeachingAllowed(diver.niv, diver.enc)) diver.enc = '';
  if (diver.form && !NEXT_LEVEL[diver.niv].includes(diver.form) && !allowedExtras.includes(diver.form)) diver.form = '';
  if (diver.niv === 'DEB') diver.nx = '';
  if (!isNitroxAllowed(diver.niv, diver.nx)) diver.nx = 'PN';
  if (!canTrainNitrox(diver)) diver.fnx = false;
  renderDiverEditor();
}

/** @param {''|'INI'} teaching */
function setEditedTeaching(teaching) {
  editedDiver.enc = teaching;
  renderDiverEditor();
}

/** @param {''|'PN'|'PNC'} nitrox */
function setEditedNitrox(nitrox) {
  editedDiver.nx = nitrox;
  if (!canTrainNitrox(editedDiver)) editedDiver.fnx = false;
  renderDiverEditor();
}

/** @param {string} training brevet ou qualification visé ('' : aucun) */
function setEditedTraining(training) {
  editedDiver.form = training;
  renderDiverEditor();
}

/**
 * Coche ou décoche une qualification complémentaire ; une qualification obtenue n'est plus « en formation ».
 * @param {string} code
 * @param {boolean} checked
 */
function toggleEditedExtra(code, checked) {
  editedDiver.ext = checked ? [...editedDiver.ext, code] : editedDiver.ext.filter((other) => other !== code);
  if (editedDiver.form === code) editedDiver.form = '';
  renderDiverEditor();
}

/**
 * Enregistre la fiche. Dans les sorties, une activité devenue impossible est remplacée par la première permise.
 * @returns {boolean} false si l'enregistrement est refusé (nom manquant)
 */
function saveEditedDiver() {
  const diver = editedDiver;
  if (!diver.nom.trim() && !diver.prenom.trim()) {
    showMessage('Indiquez au moins le nom ou le prénom du plongeur.');
    return false;
  }
  delete diver._new;

  const index = state.divers.findIndex((other) => other.id == diver.id);
  if (index < 0) state.divers.push(diver);
  else state.divers[index] = diver;

  const allowed = activitiesFor(diver);
  state.sorties.forEach((outing) => {
    if (outing.parts[diver.id] && !allowed.includes(outing.parts[diver.id])) outing.parts[diver.id] = allowed[0];
  });
  closeDiverEditor();
  return true;
}

/**
 * Supprime le plongeur édité du fichier et de toutes les sorties, après confirmation.
 * @returns {Promise<boolean>} false si l'utilisateur annule
 */
async function deleteEditedDiver() {
  const name = displayName(editedDiver).trim() || 'ce plongeur';
  if (!(await askConfirmation(`Supprimer ${name} du fichier des plongeurs et de toutes les sorties ?`, 'Supprimer'))) return false;
  const id = editedDiver.id;
  state.divers = state.divers.filter((diver) => diver.id != id);
  state.sorties.forEach((outing) => {
    delete outing.parts[id];
    removeFromGroups(outing, id);
  });
  closeDiverEditor();
  return true;
}
