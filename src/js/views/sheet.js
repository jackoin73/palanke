/**
 * Palanké — écran « Fiche sécu » : fiche de sécurité imprimable (PDF via l'impression du navigateur).
 *
 * Pages A4 de taille fixe, en paysage ou en portrait au choix (voir SHEET_LAYOUTS) : quelques palanquées
 * sur la 1re page (sous l'en-tête), davantage sur les suivantes (sans en-tête). Chaque palanquée occupe
 * 6 lignes (encadrant + 4 + plongeur supplémentaire), davantage si elle compte plus de plongeurs (dérogation) :
 * elle passe alors à la page suivante si besoin, pour que personne ne soit coupé à l'impression. La dernière
 * page est complétée par des palanquées vierges : la fiche peut être imprimée avant la plongée et complétée à la main.
 */

/** Lignes par palanquée. */
const ROWS_PER_GROUP = 6;

/** Fonction de l'encadrant selon la nature de la palanquée (affichée à côté de son nom). */
const LEADER_ROLES = { PE: 'Guide', ENS: 'Moniteur', BAP: 'Enseignant' };

/**
 * Cellules communes à une palanquée (gaz, prévu, réalisé…), selon la colonne.
 * Chacune reçoit la palanquée (absente pour un emplacement vierge) et `value(brut, unité)`,
 * qui renvoie la valeur saisie suivie de son unité, ou rien (pour écrire à la main).
 */
const GROUP_CELLS = {
  /** Profondeur et durée prévues (le mélange n'est pas indiqué sur la fiche). */
  planned: (group, value) => (group ? `${value(group.pp, ' m')}<br>${value(group.dp, ' min')}` : ''),
  immersion: (group, value) => value(group?.hi),
  exit: (group, value) => value(group?.hs),
  realDepth: (group, value) => value(group?.pr, ' m'),
  realDuration: (group, value) => value(group?.dr, ' min'),
  /** Immersion et sortie dans la même case (portrait). */
  times: (group, value) => (group ? `${value(group.hi)}<br>${value(group.hs)}` : ''),
  /** Profondeur et durée réalisées dans la même case (portrait). */
  done: (group, value) => (group ? `${value(group.pr, ' m')}<br>${value(group.dr, ' min')}` : ''),
  stops: (group, value) => value(group?.pl),
  visa: () => '',
};

/** Colonnes propres à chaque ligne : n° de palanquée (fusionné), plongeur, niveau. */
const DIVER_COLUMN_COUNT = 3;

/**
 * Mises en page de la fiche. Largeur des colonnes en mm : le total tient dans la largeur imprimable
 * (marges de 8 mm) : 281 mm en paysage, 194 mm en portrait. Les colonnes après les 3 premières
 * (n°, plongeur, niveau) sont des cellules de palanquée (clé de GROUP_CELLS).
 * `remarkWidth` : largeur ajoutée à la colonne du n° quand une palanquée a une remarque du DP (écrite
 * dans cette case), prise à parts égales sur les colonnes Plongeur et Niveau.
 */
const SHEET_LAYOUTS = {
  paysage: {
    label: 'Paysage',
    groupsOnFirstPage: 4,
    groupsOnOtherPages: 5,
    remarkWidth: 14,
    columns: [
      ['N°', 17], ['Plongeur', 62], ['Niveau · aptitudes', 64], ['Prévu', 16, 'planned'],
      ['Immersion', 16, 'immersion'], ['Sortie', 16, 'exit'], ['Prof. réelle', 15, 'realDepth'], ['Durée réelle', 15, 'realDuration'],
      ['Paliers', 45, 'stops'], ['Visa', 15, 'visa'],
    ],
  },
  portrait: {
    label: 'Portrait',
    groupsOnFirstPage: 7,
    groupsOnOtherPages: 7,
    remarkWidth: 10,
    columns: [
      ['N°', 16], ['Plongeur', 50], ['Niveau · aptitudes', 50], ['Prévu', 14, 'planned'],
      ['Immersion / sortie', 16, 'times'], ['Réalisé', 15, 'done'], ['Paliers', 22, 'stops'], ['Visa', 11, 'visa'],
    ],
  },
};

/** Mise en page choisie (paysage par défaut). */
const currentSheetLayout = () => SHEET_LAYOUTS[state.sheetOrientation] || SHEET_LAYOUTS.paysage;

/**
 * Colonnes de la fiche : celles de la mise en page, avec une colonne du n° plus large si une palanquée
 * a une remarque (la largeur totale ne change pas).
 * @param {object} layout mise en page (SHEET_LAYOUTS)
 * @param {Group[]} groups
 * @returns {Array<[string, number, string?]>} [titre, largeur en mm, cellule de palanquée]
 */
function sheetColumns(layout, groups) {
  if (!groups.some((group) => group.rq)) return layout.columns;
  const extra = layout.remarkWidth;
  return layout.columns.map(([title, width, cell], index) => {
    if (index === 0) return [title, width + extra, cell];
    if (index === 1 || index === 2) return [title, width - extra / 2, cell];
    return [title, width, cell];
  });
}

/** Lignes disponibles sur la page (0 = première page) : ses emplacements de palanquée × 6 lignes. */
const rowsOnPage = (page, layout) => (page ? layout.groupsOnOtherPages : layout.groupsOnFirstPage) * ROWS_PER_GROUP;

/** Lignes occupées par une palanquée : 6, ou une par plongeur s'ils sont plus nombreux (dérogation). */
const groupRowCount = (group) => Math.max(ROWS_PER_GROUP, (group.g ? 1 : 0) + group.m.length);

/**
 * Répartit les palanquées sur les pages, dans l'ordre : une palanquée qui ne tient plus sur la page passe
 * à la suivante ; la dernière page est complétée par des emplacements vierges (palanquée absente).
 * @param {Group[]} groups
 * @param {object} layout mise en page (SHEET_LAYOUTS)
 * @returns {Array<Array<{group: (Group|undefined), number: number}>>} par page, les palanquées et leur numéro
 */
function paginateGroups(groups, layout) {
  const pages = [];
  let page = [];
  let freeRows = rowsOnPage(0, layout);
  groups.forEach((group, index) => {
    const rows = groupRowCount(group);
    if (rows > freeRows && page.length) {
      pages.push(page);
      page = [];
      freeRows = rowsOnPage(pages.length, layout);
    }
    page.push({ group, number: index + 1 });
    freeRows -= rows;
  });
  for (let number = groups.length + 1; freeRows >= ROWS_PER_GROUP; number++) {
    page.push({ group: undefined, number });
    freeRows -= ROWS_PER_GROUP;
  }
  pages.push(page);
  return pages;
}

/**
 * Cellules « plongeur » d'une ligne (vides pour une ligne libre) : nom, puis niveau et aptitudes.
 * @param {?Diver} diver
 * @param {string} [leaderRole] fonction de l'encadrant (Guide, Moniteur…), affichée après son nom
 */
function sheetDiverCells(diver, leaderRole) {
  if (!diver) return '<td></td><td></td>';
  const role = leaderRole ? ` <span class="leader-role">· ${leaderRole}</span>` : '';
  return `<td><b>${escapeHtml(diver.nom.toUpperCase())}</b> ${escapeHtml(diver.prenom)}${role}</td><td>${escapeHtml(`${DISPLAY_LEVEL_LABELS[displayLevel(diver)]} · ${aptitudeSummary(diver)}`)}</td>`;
}

/**
 * Lignes d'une palanquée (ou d'un emplacement vierge si `group` est absent).
 * Les cellules communes à la palanquée (n°, gaz, prévu, réalisé…) s'étendent sur toutes ses lignes.
 * @param {Group|undefined} group
 * @param {number} number numéro affiché (P1, P2…)
 * @param {Array} columns colonnes de la fiche (sheetColumns)
 */
function renderSheetGroup(group, number, columns) {
  const kind = group && groupKind(group);
  // [plongeur, fonction de l'encadrant] ; l'encadrant (s'il y en a un) en premier, puis des lignes libres.
  const lines = group
    ? [group.g ? [findDiver(group.g), LEADER_ROLES[kind]] : null, ...group.m.map((id) => [findDiver(id), ''])].filter(Boolean)
    : [];
  while (lines.length < ROWS_PER_GROUP) lines.push([null, '']);

  /** Valeur saisie suivie de son unité, ou vide (pour écrire à la main). */
  const value = (raw, unit = '') => (group && raw !== '' && raw != null ? escapeHtml(raw) + unit : '');
  const span = `rowspan="${lines.length}"`;

  const groupCells = columns
    .slice(DIVER_COLUMN_COUNT)
    .map(([, , cell]) => `<td ${span}>${GROUP_CELLS[cell](group, value)}</td>`)
    .join('');

  return lines
    .map(([diver, role], index) => {
      if (index) return `<tr class="">${sheetDiverCells(diver, role)}\n</tr>`;
      const numberCell = `<td ${span} class="group-cell"><b>P${number}</b><br><small>${group ? GROUP_KIND_LABELS[kind] : ''}</small>${renderSheetRemark(group, lines.length)}</td>`;
      // Ligne de l'encadrant mise en évidence (fond gris, trait épais en dessous) : voir .leader dans app.css.
      const leaderClass = role ? ' leader' : '';
      return `<tr class="group-start${leaderClass}">${numberCell}${sheetDiverCells(diver, role)}\n${groupCells}</tr>`;
    })
    .join('');
}

/**
 * Remarque du DP sous le numéro de la palanquée. Sa hauteur est limitée à celle des lignes de la palanquée
 * (moins le numéro et la nature) : une remarque trop longue est coupée, jamais la page.
 * @param {Group|undefined} group
 * @param {number} rowCount lignes de la palanquée
 */
function renderSheetRemark(group, rowCount) {
  if (!group?.rq) return '';
  return `<div class="sheet-remark" style="max-height:calc(${rowCount} * var(--sheet-row-height) - 7mm)">${escapeHtml(group.rq)}</div>`;
}

/** En-tête de la première page : club, date, site, DP, paramètres de la sortie. */
function renderSheetHeader(outing, pageCount) {
  const director = findDiver(outing.dp);
  const directorText = director
    ? `${escapeHtml(director.nom.toUpperCase() + ' ' + director.prenom)} – ${escapeHtml(DISPLAY_LEVEL_LABELS[displayLevel(director)])}${outing.dpS ? ' (surface)' : ''}`
    : '';
  return `<div class="sheet-header"><b class="sheet-title">Fiche de sécurité — ${escapeHtml(state.club || 'Club')}</b><span>Page 1/${pageCount}</span></div>
<table class="sheet-info"><tr><td><b>Date :</b> ${escapeHtml(formatDate(outing.date))}</td><td><b>Site :</b> ${escapeHtml(outing.site)}</td><td><b>Plongée n° :</b> ${escapeHtml(outing.n)}</td><td><b>Prof. max du site :</b> ${escapeHtml(outing.prof)} m</td><td><b>Durée de référence :</b> ${escapeHtml(outing.duree ?? DEFAULT_DURATION)} min</td></tr>
<tr><td colspan="2"><b>Directeur de plongée :</b> ${directorText}</td><td colspan="3"><b>Bateau / lieu :</b> ${escapeHtml(outing.bateau)}</td></tr></table>`;
}

/** En-tête du tableau (largeurs de colonnes en mm). */
function renderSheetTableHead(columns) {
  const widths = columns.map(([, width]) => `<col style="width:${width}mm">`).join('');
  const titles = columns.map(([title]) => `<th>${title}</th>`).join('');
  return `<colgroup>${widths}</colgroup>\n<tr>${titles}</tr>`;
}

/**
 * Pied de page : sur la dernière, totaux et dérogations ; sur les autres, rappel de la sortie et n° de page.
 * Toujours la signature du DP.
 */
function renderSheetFooter(outing, page, pageCount) {
  const isLast = page === pageCount - 1;
  let left;
  if (isLast) {
    const divers = new Set(outing.pals.flatMap((group) => [group.g, ...group.m]).filter(Boolean)).size;
    const derogations = outing.pals.flatMap((group, index) =>
      group.der ? checkGroup(group, outing).filter((f) => f.isBlocking).map((f) => `P${index + 1} : ${escapeHtml(f.message)}`) : [],
    );
    const pageNumber = page ? ` — page ${page + 1}/${pageCount}` : '';
    left =
      `<span><b>Total plongeurs :</b> ${divers} · <b>Palanquées :</b> ${outing.pals.length}${pageNumber}</span>` +
      (derogations.length ? `<span class="derogations"><b>Dérogations du DP :</b> ${derogations.join(' · ')}</span>` : '');
  } else {
    left = `<span>Fiche de sécurité — ${escapeHtml(formatDate(outing.date))} · ${escapeHtml(outing.site)} — page ${page + 1}/${pageCount}</span>`;
  }
  return `<div class="sheet-footer">${left}<span class="sheet-signature"><b>Signature du DP :</b></span></div>`;
}

/** @returns {{content: string, actions?: string}} */
function renderSheetScreen() {
  const outing = currentOuting();
  if (!outing) return { content: '<h2>Fiche de sécurité</h2><p class="muted">Aucune sortie.</p>' };

  const layout = currentSheetLayout();
  const isPortrait = layout === SHEET_LAYOUTS.portrait;
  const groupsByPage = paginateGroups(outing.pals, layout);
  const pageCount = groupsByPage.length;
  const columns = sheetColumns(layout, outing.pals);
  const tableHead = renderSheetTableHead(columns);
  const pages = groupsByPage.map((pageGroups, page) => {
    const groups = pageGroups.map(({ group, number }) => renderSheetGroup(group, number, columns));
    // .sheet-content : contenu de la page, tourné d'un quart de tour quand une fiche paysage est imprimée en portrait (voir app.css).
    return `<section class="sheet-page"><div class="sheet-content">${page ? '' : renderSheetHeader(outing, pageCount)}<table class="sheet-table">${tableHead}${groups.join('')}</table>
${renderSheetFooter(outing, page, pageCount)}</div></section>`;
  });

  const orientationLabels = Object.fromEntries(Object.entries(SHEET_LAYOUTS).map(([key, { label }]) => [key, label]));
  const options = `<div class="row sheet-options"><span class="muted">Format de la fiche</span>${segmentedButtons(orientationLabels, isPortrait ? 'portrait' : 'paysage', 'data-sheet-orientation')}</div>`;
  // Format du papier à l'impression : la règle @page de app.css est en paysage ; celle-ci, plus loin dans la page, la remplace.
  const pageSize = isPortrait ? '<style>@page { size: A4 portrait; }</style>' : '';
  const actions = `<span class="spacer"></span><button class="primary" data-action="print">Imprimer / PDF</button>`;
  return { content: `${options}${pageSize}<div id="safety-sheet" class="${isPortrait ? 'portrait' : ''}">${pages.join('')}</div>`, actions };
}
