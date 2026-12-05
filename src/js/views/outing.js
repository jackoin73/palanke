/**
 * Palanké — écran « Sortie » : choix de la plongée, paramètres, directeur de plongée et participants.
 */

/** Nombre de plongées récentes affichées dans les onglets en haut de l'écran. */
const RECENT_OUTINGS_SHOWN = 8;

/** @returns {Outing} une nouvelle sortie vide, datée d'aujourd'hui */
function newOuting() {
  return {
    id: newId(),
    date: todayIso(),
    site: '',
    prof: 40,
    duree: DEFAULT_DURATION,
    n: 1,
    dp: '',
    bateau: '',
    parts: {},
    pals: [],
  };
}

/** @returns {Outing[]} les sorties, de la plus ancienne à la plus récente (date, puis numéro de plongée) */
const outingsByDate = () => state.sorties.slice().sort((a, b) => a.date.localeCompare(b.date) || a.n - b.n);

/**
 * Onglets des plongées récentes (date · site · numéro), bouton « Toutes » s'il y en a d'autres,
 * boutons « + Nouvelle » et « Importer » (sortie partagée).
 */
function renderOutingTabs() {
  const recent = outingsByDate().slice(-RECENT_OUTINGS_SHOWN);
  const hasHistory = state.sorties.length > RECENT_OUTINGS_SHOWN;
  const isHistoryOpen = isOutingHistoryShown();
  const historyButton = hasHistory
    ? `<button data-action="toggle-outing-history" class="${isHistoryOpen ? 'active' : ''}" aria-expanded="${isHistoryOpen}">Toutes (${state.sorties.length})</button>`
    : '';
  const tabs = recent.map(
    (outing) =>
      `<button data-outing-id="${escapeHtml(outing.id)}" class="${outing.id == state.cur ? 'active' : ''}">${escapeHtml(formatDate(outing.date).slice(0, 5))} · ${escapeHtml(outing.site || '?')} · P${escapeHtml(outing.n)}</button>`,
  );
  const history = isHistoryOpen ? renderOutingHistory() : '';
  return `<div class="outing-tabs">${tabs.join('')}${historyButton}<button data-action="new-outing">+ Nouvelle</button><button data-action="open-import" title="Ajouter une sortie reçue d'un autre appareil (fichier .json)">Importer</button></div>${history}`;
}

/** La liste de toutes les sorties est-elle ouverte ? (Seulement s'il y a plus de sorties que d'onglets.) */
const isOutingHistoryShown = () =>
  outingHistoryOpenedOn !== null && outingHistoryOpenedOn === state.cur && state.sorties.length > RECENT_OUTINGS_SHOWN;

/**
 * Liste de toutes les sorties, de la plus récente à la plus ancienne : les anciennes fiches de sécurité
 * restent consultables. Toucher une sortie l'affiche (et referme la liste).
 */
function renderOutingHistory() {
  const rows = outingsByDate()
    .reverse()
    .map((outing) => {
      const divers = Object.keys(outing.parts).length;
      const summary = `${divers} plongeur${divers > 1 ? 's' : ''} · ${outing.pals.length} palanquée${outing.pals.length > 1 ? 's' : ''}`;
      return (
        `<button class="history-row ${outing.id == state.cur ? 'active' : ''}" data-outing-id="${escapeHtml(outing.id)}">` +
        `<span class="name">${escapeHtml(formatDate(outing.date))} · ${escapeHtml(outing.site || '?')} · plongée ${escapeHtml(outing.n)}</span>` +
        `<small>${summary}</small></button>`
      );
    });
  return `<div class="panel outing-history"><h3>Toutes les sorties <small>(${state.sorties.length})</small></h3>${rows.join('')}</div>`;
}

/** Champs de la sortie. `data-outing-field` porte le nom du champ enregistré. */
function renderOutingFields(outing) {
  return `<div class="fields">
<div><label>Date</label><input type="date" data-outing-field="date" value="${escapeHtml(outing.date)}"></div>
<div><label>Site</label><input data-outing-field="site" value="${escapeHtml(outing.site)}"></div><div><label>Plongée n°</label><input type="number" inputmode="numeric" min="1" max="${OUTING_NUMBER_FIELDS.n[1]}" data-outing-field="n" value="${escapeHtml(outing.n)}"></div>
<div><label>Profondeur max du site (m)</label><input type="number" inputmode="numeric" min="0" max="${OUTING_NUMBER_FIELDS.prof[1]}" data-outing-field="prof" value="${escapeHtml(outing.prof)}"></div><div><label>Durée de référence (min)</label><input type="number" inputmode="numeric" min="1" max="${OUTING_NUMBER_FIELDS.duree[1]}" data-outing-field="duree" value="${escapeHtml(outing.duree ?? DEFAULT_DURATION)}"></div><div><label>Bateau / lieu</label><input data-outing-field="bateau" value="${escapeHtml(outing.bateau)}"></div><div><label>Club (fiche de sécurité)</label><input data-setting="club" value="${escapeHtml(state.club)}"></div></div>`;
}

/** Les champs de la sortie sont-ils ouverts sur téléphone ? (Par défaut : tant que le site ou le DP manque.) */
const isOutingFormShown = (outing) =>
  outingFormChoice?.outingId === outing.id ? outingFormChoice.isOpen : !outing.site || !outing.dp;

/**
 * Fige l'ouverture des champs de la sortie tant qu'on les remplit : sans cela, choisir le DP (dernier
 * champ manquant) les replierait d'un coup sur téléphone.
 */
function keepOutingFormAsShown(outing) {
  if (outingFormChoice?.outingId !== outing.id) outingFormChoice = { outingId: outing.id, isOpen: isOutingFormShown(outing) };
}

/**
 * Résumé de la sortie affiché sur téléphone à la place des champs (repliés), avec « Modifier » :
 * « 05/12/2026 · Épave du Donator · plongée 1 · 40 m · 45 min », puis le DP.
 */
function renderOutingSummary(outing) {
  const director = findDiver(outing.dp);
  const details = [formatDate(outing.date), outing.site || 'site ?', `plongée ${outing.n}`, outing.prof ? `${outing.prof} m` : '', `${outing.duree ?? DEFAULT_DURATION} min`];
  const directorText = director
    ? `DP : ${escapeHtml(displayName(director))}${outing.dpS ? ' (surface)' : ''}`
    : '<span class="warning-text">DP à choisir</span>';
  const isOpen = isOutingFormShown(outing);
  return (
    `<div class="outing-summary only-on-phone"><div><b>${escapeHtml(details.filter(Boolean).join(' · '))}</b><br>${directorText}</div>` +
    `<button data-action="toggle-outing-form" aria-expanded="${isOpen}">${isOpen ? 'Fermer' : 'Modifier'}</button></div>`
  );
}

/**
 * Outils de la liste des participants : filtre (tous, présents, absents) et inscription de tout le fichier
 * des plongeurs d'un coup (« Tous présents », « Tous absents »).
 */
function renderParticipantTools(outing) {
  const present = Object.keys(outing.parts).length;
  const absent = state.divers.length - present;
  const filters = { '': `Tous (${state.divers.length})`, present: `Présents (${present})`, absent: `Absents (${absent})` };
  return (
    `<div class="row participant-tools">${segmentedButtons(filters, participantFilter, 'data-participant-filter')}<span class="spacer"></span>` +
    `<button data-action="mark-all-present" ${absent ? '' : 'disabled'}>Tous présents</button>` +
    `<button data-action="mark-all-absent" ${present ? '' : 'disabled'}>Tous absents</button></div>`
  );
}

/**
 * Choix du directeur de plongée parmi les participants présents qualifiés (N5, MF1, MF2),
 * puis interrupteur « plonge / reste en surface ».
 */
function renderDirectorChoice(outing) {
  const candidates = state.divers.filter(
    (diver) => outing.parts[diver.id] && (diver.niv === 'N5' || aptitudes(diver).teacherLevel >= 3),
  );
  if (!candidates.length) return '<small>Aucun N5, MF1 ou MF2 parmi les participants.</small>';

  const options = Object.fromEntries(
    candidates.map((diver) => [diver.id, escapeHtml(displayName(diver)) + ' · ' + (isMonitorLevel(diver.enc) ? diver.enc : 'N5')]),
  );
  const modeChoice = outing.dp
    ? '<div style="margin-top:8px">' +
      segmentedButtons({ P: 'Le DP plonge', S: 'Le DP reste en surface' }, outing.dpS ? 'S' : 'P', 'data-director-mode') +
      '</div>'
    : '';
  return segmentedButtons(options, outing.dp, 'data-director') + modeChoice;
}

/** Liste de tous les plongeurs (présents en premier) avec le choix absent / exploration / formation. */
function renderParticipants(outing) {
  const divers = state.divers
    .filter((diver) => diverMatchesSearch(diver, searchQuery))
    .filter((diver) => !participantFilter || (participantFilter === 'present') === !!outing.parts[diver.id])
    .sort((a, b) => !!outing.parts[b.id] - !!outing.parts[a.id] || a.nom.localeCompare(b.nom));

  const rows = divers.map((diver) => {
    const options = { '': '—', ...Object.fromEntries(activitiesFor(diver).map((activity) => [activity, ACTIVITY_LABELS[activity]])) };
    const choice = segmentedButtons(options, outing.parts[diver.id], 'data-activity', undefined, `data-diver-id="${escapeHtml(diver.id)}"`);
    return `<div class="list-row participant-row ${outing.parts[diver.id] ? '' : 'absent'}"><span class="name">${escapeHtml(displayName(diver))}</span>${diverTags(diver)}<span class="spacer"></span>${choice}</div>`;
  });
  return `<div class="list">${rows.join('')}</div>`;
}

/** @returns {{content: string, actions?: string}} */
function renderOutingScreen() {
  const outing = currentOuting();
  const tabs = renderOutingTabs();
  if (!outing) return { content: `<h2>Sortie</h2>${tabs}<p class="muted">Créez une sortie pour commencer.</p>` };

  const count = Object.keys(outing.parts).length;
  // Sur téléphone, les champs sont repliés derrière un résumé (voir .outing-form dans app.css).
  const formClass = isOutingFormShown(outing) ? 'open' : '';
  const content = `<h2>Sortie</h2>${tabs}${renderOutingSummary(outing)}<div class="panel outing-form ${formClass}">${renderOutingFields(outing)}
<label>Directeur de plongée</label>${renderDirectorChoice(outing)}</div>
<div class="row"><h3 class="spacer">Participants <small>(${count})</small></h3><input id="search" placeholder="Rechercher…" value="${escapeHtml(searchQuery)}" style="max-width:260px"></div>
${renderParticipantTools(outing)}${renderParticipants(outing)}`;

  const actions =
    `<span class="muted hide-on-phone">${count} participant(s)</span><span class="spacer"></span>` +
    // + / − : boutons compacts (la barre reste sur deux lignes au plus sur téléphone).
    `<button class="square" data-action="next-dive" title="Plongée suivante (même site, même équipe)" aria-label="Plongée suivante">+</button>` +
    `<button class="square" data-action="delete-outing" title="Supprimer la sortie" aria-label="Supprimer la sortie">−</button>` +
    `<button data-action="share-outing" title="Fichier de la sortie et de ses palanquées, à envoyer à un autre appareil">Partager</button>` +
    `<button class="primary" data-action="generate">Générer<span class="hide-on-phone"> les palanquées</span> →</button>`;
  return { content, actions };
}

/* =========================================================================
 * Actions de l'écran Sortie
 * ========================================================================= */

/** Crée une sortie vide et l'affiche (sans site ni DP, ses champs sont ouverts pour la renseigner). */
function createOuting() {
  const outing = newOuting();
  state.sorties.push(outing);
  state.cur = outing.id;
}

/**
 * Inscrit en exploration, après confirmation, tous les plongeurs du fichier qui ne participent pas encore.
 * @returns {Promise<boolean>} false si l'utilisateur annule
 */
async function markAllPresent(outing) {
  const absentDivers = state.divers.filter((diver) => !outing.parts[diver.id]);
  const question = `Inscrire les ${absentDivers.length} plongeur(s) absents à la sortie, en exploration ?`;
  if (!(await askConfirmation(question, 'Tous présents'))) return false;
  absentDivers.forEach((diver) => setParticipation(outing, diver.id, 'PE'));
  return true;
}

/**
 * Marque tous les participants absents, après confirmation : ils sont retirés des palanquées et du poste de DP.
 * @returns {Promise<boolean>} false si l'utilisateur annule
 */
async function markAllAbsent(outing) {
  const count = Object.keys(outing.parts).length;
  const question = `Marquer les ${count} participant(s) absents ? Ils seront retirés des palanquées${outing.dp ? ' et du poste de DP' : ''}.`;
  if (!(await askConfirmation(question, 'Tous absents'))) return false;
  Object.keys(outing.parts).forEach((diverId) => setParticipation(outing, diverId, ''));
  return true;
}

/**
 * Prépare la plongée suivante : mêmes participants et palanquées, numéro + 1, paramètres réalisés et
 * remarques effacés.
 * @param {Outing} outing
 */
function createNextDive(outing) {
  const next = deepCopy(outing);
  next.id = newId();
  next.n = +outing.n + 1;
  next.pals.forEach((group) => {
    group.id = newId();
    Object.assign(group, { hi: '', hs: '', pr: '', dr: '', pl: '', der: false });
    delete group.rq; // remarque propre à la fiche de cette plongée
  });
  state.sorties.push(next);
  state.cur = next.id;
}

/**
 * Supprime la sortie après confirmation et affiche la dernière restante.
 * @returns {Promise<boolean>} false si l'utilisateur annule
 */
async function deleteOuting(outing) {
  const description = `du ${formatDate(outing.date)}${outing.site ? ' à ' + outing.site : ''} (plongée n° ${outing.n})`;
  if (!(await askConfirmation(`Supprimer la sortie ${description} et ses palanquées ?`, 'Supprimer'))) return false;
  state.sorties = state.sorties.filter((other) => other !== outing);
  state.cur = outingsByDate().at(-1)?.id || null; // la plus récente
  return true;
}

/**
 * Inscrit un plongeur à une activité, ou le marque absent ('' ) : il est alors retiré des palanquées,
 * et du poste de DP s'il l'occupait.
 * @param {Outing} outing
 * @param {string} diverId
 * @param {''|'PE'|'ENS'} activity
 */
function setParticipation(outing, diverId, activity) {
  if (activity) {
    outing.parts[diverId] = activity;
    return;
  }
  delete outing.parts[diverId];
  removeFromGroups(outing, diverId);
  if (outing.dp == diverId) outing.dp = '';
}

/**
 * Le DP plonge ('P') ou reste en surface ('S') ; en surface, il est retiré des palanquées.
 * @param {Outing} outing
 * @param {'P'|'S'} mode
 */
function setDirectorMode(outing, mode) {
  outing.dpS = mode === 'S';
  if (outing.dpS) removeFromGroups(outing, outing.dp);
}

/**
 * Modifie un champ de la sortie.
 * La date ne peut pas être effacée : elle sert aux contrôles (CACI, âge) ; effacée, la précédente est gardée.
 * Les nombres restent dans les limites de OUTING_NUMBER_FIELDS (js/data.js), les mêmes qu'à la relecture :
 * trop petit, la valeur minimale ou par défaut ; trop grand, refusé (la valeur précédente est gardée).
 * @param {Outing} outing
 * @param {string} field nom du champ enregistré
 * @param {string} value
 * @returns {?string} message à afficher si la valeur est refusée
 */
function setOutingField(outing, field, value) {
  if (field in OUTING_NUMBER_FIELDS) {
    const refusal = tooLargeNumberMessage(value, OUTING_NUMBER_FIELDS[field][1]);
    if (refusal) return refusal;
  }
  if (field === 'prof' || field === 'duree') setReferenceValue(outing, field, value);
  else if (field === 'date') outing.date = value || outing.date;
  else if (field === 'n') outing.n = Math.max(1, Math.round(+value) || 1);
  else outing[field] = value;
  return null;
}

/**
 * Modifie la profondeur du site ou la durée de référence et reporte la nouvelle valeur sur les palanquées
 * qui avaient la valeur précédente (pas sur celles modifiées à la main). La profondeur reste plafonnée
 * par les prérogatives de chaque palanquée.
 * @param {Outing} outing
 * @param {'prof'|'duree'} field
 * @param {string} value
 */
function setReferenceValue(outing, field, value) {
  if (field === 'duree') {
    const previous = +outing.duree || DEFAULT_DURATION;
    outing.duree = +value >= OUTING_NUMBER_FIELDS.duree[0] ? +value : DEFAULT_DURATION;
    outing.pals.forEach((group) => {
      if (+group.dp === previous) group.dp = outing.duree;
    });
  } else {
    const previousDepths = outing.pals.map((group) => reachableDepth(group, outing));
    outing.prof = Math.max(0, +value) || 0;
    outing.pals.forEach((group, index) => {
      if (+group.pp === previousDepths[index]) group.pp = reachableDepth(group, outing);
    });
  }
}

/**
 * Remplace les palanquées par une proposition automatique de palanquées conformes
 * (après confirmation s'il y en avait). Voir generateGroups dans js/planner.js.
 * @returns {Promise<boolean>} false si l'utilisateur annule
 */
async function regenerateGroups(outing) {
  if (outing.pals.length && !(await askConfirmation('Remplacer les palanquées existantes par une nouvelle proposition ?', 'Remplacer'))) return false;
  outing.pals = generateGroups(outing);
  return true;
}
