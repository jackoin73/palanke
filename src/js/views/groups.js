// @ts-check
/**
 * Palanké — écran « Palanquées » : plongeurs à placer, contrôle de la sortie et cartes des palanquées.
 *
 * Déplacer un plongeur : glisser-déposer (js/drag-drop.js), ou toucher le plongeur puis sa destination.
 */

/* =========================================================================
 * Modification des palanquées
 * ========================================================================= */

/**
 * Retire un plongeur de toutes les palanquées de la sortie (comme membre ou comme encadrant).
 * @param {Outing} outing
 * @param {string} diverId
 */
function removeFromGroups(outing, diverId) {
  outing.pals.forEach((group) => {
    group.m = group.m.filter((id) => id !== diverId);
    if (group.g === diverId) group.g = null;
  });
}

/**
 * Place un plongeur dans une palanquée (en le retirant d'où il était).
 * @param {Outing} outing
 * @param {Group} group
 * @param {string} diverId
 * @param {boolean} [asLeader] en encadrant : l'encadrant précédent redevient simple membre
 */
function moveDiverToGroup(outing, group, diverId, asLeader = false) {
  removeFromGroups(outing, diverId);
  if (!asLeader) {
    group.m.push(diverId);
    return;
  }
  if (group.g) group.m.push(group.g);
  group.g = diverId;
}

/**
 * Désigne un membre de la palanquée comme guide / moniteur.
 * @param {Group} group
 * @param {string} diverId
 */
function makeLeader(group, diverId) {
  group.m = group.m.filter((id) => id !== diverId);
  if (group.g) group.m.push(group.g);
  group.g = diverId;
}

/**
 * Modifie un champ d'une palanquée. Les nombres restent dans les limites de GROUP_NUMBER_FIELDS (js/data.js) :
 * trop petit (profondeur négative, O₂ sous 21 %…), la valeur par défaut ; trop grand, refusé, la valeur
 * précédente est gardée (255 tapé pour 25 ne doit pas effacer la profondeur et ses contrôles).
 * @param {Group} group
 * @param {string} field nom du champ enregistré
 * @param {string|boolean} value
 * @returns {?string} message à afficher si la valeur est refusée
 */
function setGroupField(group, field, value) {
  if (field === 'rq') {
    setGroupRemark(group, String(value));
    return null;
  }
  if (field === 'der') {
    setDerogation(group, currentOuting(), Boolean(value));
    return null;
  }
  if (!(field in GROUP_NUMBER_FIELDS)) {
    group[field] = value;
    return null;
  }
  const numberField = /** @type {'pp'|'dp'|'pr'|'dr'} */ (field);
  const refusal = tooLargeNumberMessage(String(value), GROUP_NUMBER_FIELDS[numberField][1]);
  if (!refusal) group[numberField] = cleanGroupNumber(numberField, value);
  return refusal;
}

/**
 * Accorde ou retire la dérogation du DP. Elle ne vaut que pour les erreurs affichées à ce moment.
 * @param {Group} group
 * @param {Outing} outing
 * @param {boolean} isGranted
 */
function setDerogation(group, outing, isGranted) {
  group.der = isGranted;
  if (isGranted) group.derOk = derogationKeys(group, checkGroup(group, outing));
  else delete group.derOk;
}

/**
 * Remarque du DP sur une palanquée (fiche de sécurité). Effacée, le champ disparaît de la palanquée.
 * @param {Group} group
 * @param {string} text
 */
function setGroupRemark(group, text) {
  const remark = String(text).trim().slice(0, MAX_REMARK_LENGTH);
  if (remark) group.rq = remark;
  else delete group.rq;
}

/**
 * Ouvre le champ « Remarque » d'une palanquée qui n'en a pas encore, curseur dedans.
 * @param {Group} group
 */
function openGroupRemark(group) {
  openedRemarkGroupIds.add(group.id);
  render();
  $(`[data-group-id="${CSS.escape(group.id)}"] [data-group-field=rq]`)?.focus();
}

/** Ajoute une palanquée d'exploration vide, à la profondeur du site et à la durée de référence. */
function addEmptyGroup(outing) {
  outing.pals.push(newGroup('PE', null, [], Math.min(+outing.prof || 60, 60), +outing.duree || DEFAULT_DURATION));
}

/**
 * Supprime une palanquée (après confirmation si elle n'est pas vide) ; ses plongeurs retournent « À placer ».
 * @returns {Promise<boolean>} false si l'utilisateur annule
 */
async function deleteGroup(outing, group) {
  const number = outing.pals.indexOf(group) + 1;
  const question = `Supprimer la palanquée P${number} ? Ses plongeurs retournent dans « À placer ».`;
  if ((group.m.length || group.g) && !(await askConfirmation(question, 'Supprimer'))) return false;
  outing.pals = outing.pals.filter((other) => other !== group);
  return true;
}

/* =========================================================================
 * Affichage
 * ========================================================================= */

/**
 * Carte d'un plongeur, déplaçable.
 * @param {string} diverId
 * @param {Group} [group]    palanquée qui le contient (absent : liste « À placer »)
 * @param {boolean} [isLeader]
 * @returns {?SafeHtml} null si le plongeur n'est plus dans le fichier
 */
function renderDiverChip(diverId, group, isLeader) {
  const diver = findDiver(diverId);
  if (!diver) return null;
  const classes = ['chip', isLeader ? 'leader' : '', selectedDiverId == diverId ? 'selected' : ''].join(' ');
  const leaderButton =
    group &&
    !isLeader &&
    html`<button data-action="make-leader" data-diver-id="${diverId}" title="Désigner ${group.t === 'ENS' ? 'moniteur' : 'guide'}">★</button>`;
  return html`<div class="${classes}" data-action="select-diver" data-diver-id="${diverId}"><span class="name">${isLeader ? '★ ' : ''}${displayName(diver)}</span>${diverTags(diver)}${leaderButton}</div>`;
}

/**
 * Liste de contrôles réglementaires.
 * @param {Finding[]} findings
 * @returns {SafeHtml[]}
 */
const renderFindings = (findings) =>
  findings.map((finding) => html`<div class="finding ${finding.isBlocking ? 'blocking' : 'warning'}">${finding.isBlocking ? '✖' : '!'} ${finding.message}</div>`);

/** Tampon de la carte selon l'état de la palanquée (groupStatus) : texte et couleur. */
const GROUP_STAMPS = {
  'non-compliant': ['NON CONFORME', 'var(--error)'],
  overdue: ['EN RETARD', 'var(--error)'],
  derogation: ['DÉROGATION', 'var(--warning)'],
  incomplete: ['À COMPLÉTER', 'var(--warning)'],
  compliant: ['CONFORME', 'var(--ok)'],
};

/** Nombre de palanquées dans l'un des états donnés (voir groupStatus). */
const countGroups = (outing, statuses) => outing.pals.filter((group) => statuses.includes(groupStatus(group, checkGroup(group, outing)))).length;

/** Nombre de points bloquants : palanquées non conformes sans dérogation ou en retard + erreurs de la sortie. */
function countBlockingIssues(outing, outingFindings) {
  return countGroups(outing, ['non-compliant', 'overdue']) + outingFindings.filter((f) => f.isBlocking).length;
}

/** @returns {{content: SafeHtml, actions?: SafeHtml}} */
function renderGroupsScreen() {
  const outing = currentOuting();
  if (!outing) return { content: html`<h2>Palanquées</h2><p class="muted">Créez d'abord une sortie.</p>` };

  const unplaced = unplacedParticipants(outing);
  const outingFindings = checkOuting(outing);
  const blocking = countBlockingIssues(outing, outingFindings);

  const hint = selectedDiverId
    ? 'Touchez une palanquée, ou ici pour retirer.'
    : unplaced.length
      ? 'Touchez un plongeur puis sa palanquée, ou glissez-le (appui long sur écran tactile).'
      : '✔ Tout le monde est placé.';
  /** Activité du plongeur à placer, et pourquoi il ne peut pas plonger le cas échéant. */
  const unplacedNote = (id) => ACTIVITY_LABELS[outing.parts[id]] + (hasValidCertificate(findDiver(id), outing.date) ? '' : ' · CACI expiré');
  const pool = unplaced.map((id) => html`${renderDiverChip(id)}<div style="margin:-4px 0 6px 12px"><small>${unplacedNote(id)}</small></div>`);

  const incomplete = countGroups(outing, ['incomplete']);
  const incompleteText = `${incomplete} palanquée(s) sans profondeur prévue`;
  const summary =
    !blocking &&
    (incomplete ? html`<div class="finding warning">! ${incompleteText}</div>` : html`<div class="finding" style="color:var(--ok)">✔ Conforme</div>`);

  const content = html`<h2>Palanquées <small>${formatDate(outing.date)} · ${outing.site} · plongée ${outing.n}</small></h2><div class="board"><div>
<div class="panel ${selectedDiverId ? 'drop-hint' : ''}" data-action="drop-in-pool"><h3>À placer <small>(${unplaced.length})</small></h3><small>${hint}</small>${pool}</div>
<div class="panel"><h3>Sortie</h3>${renderFindings(outingFindings)}${summary}</div></div>
<div class="group-grid">${outing.pals.map((group, index) => renderGroupCard(group, index, outing))}</div></div>`;

  const status = blocking
    ? html`<b style="color:var(--error)">✖ ${blocking} point(s) bloquant(s)</b>`
    : incomplete
      ? html`<b style="color:var(--warning)">! À compléter</b>`
      : html`<b style="color:var(--ok)">✔ Conforme</b>`;
  const completeButton =
    unplaced.length > 0 &&
    outing.pals.length > 0 &&
    html`<button data-action="complete-groups" title="Place les plongeurs restants : dans une palanquée existante qui a de la place, sinon dans de nouvelles palanquées conformes">Compléter</button>`;
  const actions = html`<span class="muted hide-on-phone">${outing.pals.length} palanquée(s)</span>${status}<span class="spacer"></span><button data-action="generate">${outing.pals.length ? 'Regénérer' : 'Générer'}</button>${completeButton}<button class="primary" data-action="add-group">+ Palanquée</button>`;
  return { content, actions };
}

/** Champ numérique ou texte d'une palanquée (`data-group-field` porte le nom du champ enregistré). */
function groupInput(group, field, label, type = 'number') {
  const numericKeyboard = type === 'number' && html`inputmode="numeric" min="0" max="${GROUP_NUMBER_FIELDS[field][1]}"`;
  return html`<div><label>${label}</label><input type="${type}" data-group-field="${field}" value="${group[field]}" ${numericKeyboard}></div>`;
}

/** Les paramètres prévus d'une palanquée sont-ils ouverts sur téléphone ? (Par défaut : s'il en manque un.) */
const isGroupPlanShown = (group) => groupPlanChoices.get(group.id) ?? (group.pp === '' || group.dp === '');

/**
 * Fige l'ouverture des paramètres prévus tant qu'on les remplit : sans cela, saisir la durée (dernier champ
 * manquant) les replierait d'un coup sur téléphone.
 */
function keepGroupPlanAsShown(group) {
  if (!groupPlanChoices.has(group.id)) groupPlanChoices.set(group.id, isGroupPlanShown(group));
}

/**
 * Paramètres prévus (profondeur, durée). Sur téléphone, un résumé « Prévu : 40 m · 45 min » avec
 * « Modifier » remplace les champs une fois remplis (voir .group-plan dans app.css).
 */
function renderGroupPlan(group) {
  const isOpen = isGroupPlanShown(group);
  const summary = [group.pp === '' ? 'profondeur ?' : `${group.pp} m`, group.dp === '' ? 'durée ?' : `${group.dp} min`].join(' · ');
  return html`<div class="group-plan-summary only-on-phone"><span>Prévu : <b>${summary}</b></span><button data-action="toggle-group-plan" aria-expanded="${String(isOpen)}">${isOpen ? 'Fermer' : 'Modifier'}</button></div><div class="group-params group-plan ${isOpen ? 'open' : ''}">${groupInput(group, 'pp', 'Prof. prévue')}${groupInput(group, 'dp', 'Durée prévue')}</div>`;
}

/** Champ heure d'une palanquée (modifiable une fois l'heure mise avec le bouton ⏱). */
function groupTimeInput(group, field, label) {
  return html`<div><label>${label}</label><input type="time" data-group-field="${field}" value="${group[field]}"></div>`;
}

/**
 * Heures d'immersion et de sortie : un grand bouton « ⏱ Mise à l'eau » qui met l'heure actuelle, puis
 * l'heure (modifiable) et « ⏱ Sortie de l'eau ». Effacer l'heure fait revenir le bouton.
 */
function renderGroupTimes(group) {
  const timeButton = (field, label) => html`<button class="time-button" data-action="set-time" data-time-field="${field}">⏱ ${label}</button>`;
  if (!group.hi && !group.hs) return timeButton('hi', "Mise à l'eau");
  const exit = group.hs ? groupTimeInput(group, 'hs', 'Sortie') : html`<div><label>Sortie</label>${timeButton('hs', "Sortie de l'eau")}</div>`;
  return html`<div class="group-times">${groupTimeInput(group, 'hi', 'Immersion')}${exit}</div>`;
}

/** Paramètres réalisés : profondeur, durée, paliers (sur téléphone, seulement une fois la palanquée à l'eau). */
const renderGroupDone = (group) =>
  html`<div class="group-done"><div class="group-params">${groupInput(group, 'pr', 'Prof. réelle')}${groupInput(group, 'dr', 'Durée réelle')}</div>${groupInput(group, 'pl', 'Paliers', 'text')}</div>`;

/**
 * Remarque du DP (reportée sur la fiche de sécurité, sans effet sur les contrôles). Sans remarque, un petit
 * bouton « ✎ Remarque » ouvre le champ, pour garder la carte courte.
 */
function renderGroupRemark(group) {
  if (!group.rq && !openedRemarkGroupIds.has(group.id)) {
    return html`<button class="remark-button" data-action="open-group-remark">✎ Remarque</button>`;
  }
  return html`<div class="group-remark"><label>Remarque <small>(fiche de sécurité)</small></label><input data-group-field="rq" maxlength="${MAX_REMARK_LENGTH}" value="${group.rq}" placeholder="Ex. : bouée orange, retour par le mouillage"></div>`;
}

/**
 * Carte d'une palanquée : type, encadrant, plongeurs, paramètres, contrôles, dérogation et tampon de conformité.
 * @param {Group} group
 * @param {number} index position dans la sortie (P1, P2…)
 * @param {Outing} outing
 */
function renderGroupCard(group, index, outing) {
  const kind = groupKind(group);
  const findings = checkGroup(group, outing);
  const status = groupStatus(group, findings);

  const leaderLabel = kind === 'ENS' ? 'Moniteur' : kind === 'BAP' ? 'Enseignant' : 'Guide';
  // Sans encadrant : seule l'autonomie est permise ; formation, baptême et exploration encadrée en exigent un.
  const noLeader =
    kind === 'PA'
      ? html`<small>Aucun guide : palanquée autonome (glissez un guide ici ou touchez ★)</small>`
      : html`<div class="finding blocking">Aucun ${leaderLabel.toLowerCase()} — glissez quelqu'un ici ou touchez ★</div>`;
  const membersLabel = kind === 'ENS' ? 'Élèves' : kind === 'BAP' ? 'Baptisé' : 'Plongeurs';
  const chips = group.m.map((id) => renderDiverChip(id, group)).filter(Boolean);
  const members = chips.length ? chips : html`<small>vide</small>`;

  const isDerogated = isDerogationValid(group, findings);
  const derogation =
    complianceErrors(findings).length > 0 &&
    html`<label class="checkbox" style="color:var(--warning)"><input type="checkbox" data-group-field="der" ${isDerogated ? 'checked' : ''}>${group.der && !isDerogated ? 'Erreurs changées : confirmer la dérogation DP' : 'Dérogation DP — sous ma responsabilité'}</label>`;
  const [stampText, stampColor] = GROUP_STAMPS[status];
  const isBeforeDive = !group.hi && !group.hs && !group.pr && !group.dr && !group.pl;

  return html`<div class="group-card ${status} ${isBeforeDive ? 'before-dive' : ''} ${selectedDiverId ? 'drop-hint' : ''}" style="--kind-color:var(--kind-${kind})" data-action="drop-in-group" data-group-id="${group.id}">
<header><span class="group-number">P${index + 1}</span>${segmentedButtons(GROUP_TYPE_LABELS, group.t === 'ENS' ? 'ENS' : 'PE', 'data-group-type')}<small class="group-kind">${GROUP_KIND_SHORT_LABELS[kind]}</small><span class="spacer"></span><button class="icon" data-action="delete-group" title="Supprimer">✕</button></header><div class="group-body">
<div data-leader-slot><label>${leaderLabel}</label>${group.g ? renderDiverChip(group.g, group, true) : noLeader}</div>
<label>${membersLabel}</label>${members}
${renderGroupPlan(group)}${renderGroupTimes(group)}${renderGroupDone(group)}${renderGroupRemark(group)}
<div style="margin-top:8px">${renderFindings(findings)}</div>
${derogation}
<div style="height:18px"></div><span class="stamp" style="color:${stampColor}">${stampText}</span></div></div>`;
}
