// @ts-check
/**
 * Palanké — écran « Fiche sécu » : fiche de sécurité à l'écran, et données communes avec le PDF
 * (js/sheet-pdf.js) : colonnes, répartition sur les pages, texte de chaque case.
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
 * Valeur saisie suivie de son unité, ou '' si elle n'est pas saisie (la case reste à remplir à la main).
 * @param {*} raw
 * @param {string} [unit]
 */
const valueWithUnit = (raw, unit = '') => (raw !== '' && raw != null ? raw + unit : '');

/**
 * Cellules communes à une palanquée (prévu, réalisé…), selon la colonne : lignes de texte de la case.
 * Chacune reçoit la palanquée, absente pour un emplacement vierge (aucune ligne).
 */
const GROUP_CELLS = {
  /** Profondeur et durée prévues (le mélange n'est pas indiqué sur la fiche). */
  planned: (group) => (group ? [valueWithUnit(group.pp, ' m'), valueWithUnit(group.dp, ' min')] : []),
  immersion: (group) => (group ? [valueWithUnit(group.hi)] : []),
  exit: (group) => (group ? [valueWithUnit(group.hs)] : []),
  realDepth: (group) => (group ? [valueWithUnit(group.pr, ' m')] : []),
  realDuration: (group) => (group ? [valueWithUnit(group.dr, ' min')] : []),
  /** Immersion et sortie dans la même case (portrait). */
  times: (group) => (group ? [valueWithUnit(group.hi), valueWithUnit(group.hs)] : []),
  /** Profondeur et durée réalisées dans la même case (portrait). */
  done: (group) => (group ? [valueWithUnit(group.pr, ' m'), valueWithUnit(group.dr, ' min')] : []),
  stops: (group) => (group ? [valueWithUnit(group.pl)] : []),
  visa: () => [],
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
 * @param {number} [minimumPages] nombre de pages au moins (complétées par des emplacements vierges)
 * @returns {Array<Array<{group: (Group|undefined), number: number}>>} par page, les palanquées et leur numéro
 */
function paginateGroups(groups, layout, minimumPages = 1) {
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
  let number = groups.length + 1;
  for (; freeRows >= ROWS_PER_GROUP; number++) {
    page.push({ group: undefined, number });
    freeRows -= ROWS_PER_GROUP;
  }
  pages.push(page);
  // Pages entières d'emplacements vierges, jusqu'au nombre de pages demandé (fiche vierge).
  while (pages.length < minimumPages) {
    const blankPage = [];
    for (let rows = rowsOnPage(pages.length, layout); rows >= ROWS_PER_GROUP; rows -= ROWS_PER_GROUP) {
      blankPage.push({ group: undefined, number: number++ });
    }
    pages.push(blankPage);
  }
  return pages;
}

/**
 * Niveau et aptitudes d'un plongeur sur la fiche, ex. « N4 / GP · PE-60 / PA-60 / PNC / GP ».
 * @param {Diver} diver
 */
const sheetLevelText = (diver) => `${DISPLAY_LEVEL_LABELS[displayLevel(diver)]} · ${aptitudeSummary(diver)}`;

/**
 * Lignes d'une palanquée sur la fiche : l'encadrant (s'il y en a un) avec sa fonction, puis les plongeurs,
 * complétées par des lignes libres jusqu'à 6 (aucun plongeur pour un emplacement vierge).
 * @param {Group|undefined} group
 * @returns {Array<{diver: ?Diver, role: string}>} role : fonction de l'encadrant (Guide, Moniteur…), '' sinon
 */
function sheetGroupLines(group) {
  const lines = [];
  if (group?.g) lines.push({ diver: findDiver(group.g), role: LEADER_ROLES[groupKind(group)] });
  (group?.m ?? []).forEach((id) => lines.push({ diver: findDiver(id), role: '' }));
  while (lines.length < ROWS_PER_GROUP) lines.push({ diver: null, role: '' });
  return lines;
}

/**
 * Cellules « plongeur » d'une ligne (vides pour une ligne libre) : nom, puis niveau et aptitudes.
 * @param {?Diver} diver
 * @param {string} [leaderRole] fonction de l'encadrant (Guide, Moniteur…), affichée après son nom
 * @returns {SafeHtml}
 */
function sheetDiverCells(diver, leaderRole) {
  if (!diver) return html`<td></td><td></td>`;
  const role = leaderRole && html` <span class="leader-role">· ${leaderRole}</span>`;
  return html`<td><b>${diver.nom.toUpperCase()}</b> ${diver.prenom}${role}</td><td>${sheetLevelText(diver)}</td>`;
}

/**
 * Lignes d'une palanquée (ou d'un emplacement vierge si `group` est absent).
 * Les cellules communes à la palanquée (n°, prévu, réalisé…) s'étendent sur toutes ses lignes.
 * @param {Group|undefined} group
 * @param {number} number numéro affiché (P1, P2…)
 * @param {Array} columns colonnes de la fiche (sheetColumns)
 * @returns {SafeHtml[]} une ligne de tableau par ligne de la palanquée
 */
function renderSheetGroup(group, number, columns) {
  const kind = group && groupKind(group);
  const lines = sheetGroupLines(group).map(({ diver, role }) => /** @type {[?Diver, string]} */ ([diver, role]));
  const rowCount = lines.length;

  /** Texte d'une case de palanquée : ses lignes, séparées par des retours à la ligne. */
  const cellLines = (cell) => GROUP_CELLS[cell](group).map((line, index) => (index ? html`<br>${line}` : line));
  const groupCells = columns.slice(DIVER_COLUMN_COUNT).map(([, , cell]) => html`<td rowspan="${rowCount}">${cellLines(cell)}</td>`);

  return lines.map(([diver, role], index) => {
    if (index) return html`<tr class="">${sheetDiverCells(diver, role)}\n</tr>`;
    const numberCell = html`<td rowspan="${rowCount}" class="group-cell"><b>P${number}</b><br><small>${group ? GROUP_KIND_LABELS[kind] : ''}</small>${renderSheetRemark(group, rowCount)}</td>`;
    // Ligne de l'encadrant mise en évidence (fond gris, trait épais en dessous) : voir .leader dans app.css.
    const leaderClass = role ? ' leader' : '';
    return html`<tr class="group-start${leaderClass}">${numberCell}${sheetDiverCells(diver, role)}\n${groupCells}</tr>`;
  });
}

/**
 * Remarque du DP sous le numéro de la palanquée. Sa hauteur est limitée à celle des lignes de la palanquée
 * (moins le numéro et la nature) : une remarque trop longue est coupée, jamais la page.
 * @param {Group|undefined} group
 * @param {number} rowCount lignes de la palanquée
 * @returns {?SafeHtml} null sans remarque
 */
function renderSheetRemark(group, rowCount) {
  if (!group?.rq) return null;
  return html`<div class="sheet-remark" style="max-height:calc(${rowCount} * var(--sheet-row-height) - 7mm)">${group.rq}</div>`;
}

/**
 * Directeur de plongée sur la fiche, ex. « PETIT Julie – MF1 (surface) » ; '' s'il n'est pas choisi.
 * @param {Outing} outing
 */
function sheetDirectorText(outing) {
  const director = findDiver(outing.dp);
  if (!director) return '';
  return `${director.nom.toUpperCase()} ${director.prenom} – ${DISPLAY_LEVEL_LABELS[displayLevel(director)]}${outing.dpS ? ' (surface)' : ''}`;
}

/**
 * Renseignements de la sortie en tête de la fiche : [libellé, valeur], dans l'ordre d'affichage
 * (les 5 premiers sur la 1re ligne, DP et bateau sur la 2e).
 * @param {Outing} outing
 * @returns {Array<[string, string]>}
 */
function sheetOutingInfo(outing) {
  return [
    ['Date', formatDate(outing.date)],
    ['Site', outing.site],
    ['Plongée n°', String(outing.n)],
    ['Prof. max du site', valueWithUnit(outing.prof, ' m')],
    ['Durée de référence', valueWithUnit(outing.duree ?? DEFAULT_DURATION, ' min')],
    ['Directeur de plongée', sheetDirectorText(outing)],
    ['Bateau / lieu', outing.bateau],
  ];
}

/**
 * Totaux de la sortie (pied de la dernière page).
 * @param {Outing} outing
 * @returns {{divers: number, groups: number}}
 */
function sheetTotals(outing) {
  const divers = new Set(outing.pals.flatMap((group) => [group.g, ...group.m]).filter(Boolean)).size;
  return { divers, groups: outing.pals.length };
}

/**
 * Dérogations du DP (pied de la dernière page) : erreurs acceptées sur chaque palanquée en dérogation,
 * ex. « P2 : Baptême : 6 m maximum ».
 * @param {Outing} outing
 * @returns {string[]}
 */
function sheetDerogations(outing) {
  return outing.pals.flatMap((group, index) => {
    const findings = checkGroup(group, outing);
    return isDerogationValid(group, findings) ? complianceErrors(findings).map((f) => `P${index + 1} : ${f.message}`) : [];
  });
}

/** En-tête de la première page : club, date, site, DP, paramètres de la sortie. */
function renderSheetHeader(outing, pageCount) {
  const info = sheetOutingInfo(outing).map(([label, value]) => html`<b>${label} :</b> ${value}`);
  return html`<div class="sheet-header"><b class="sheet-title">Fiche de sécurité — ${state.club || 'Club'}</b><span>Page 1/${pageCount}</span></div>
<table class="sheet-info"><tr>${info.slice(0, 5).map((cell) => html`<td>${cell}</td>`)}</tr>
<tr><td colspan="2">${info[5]}</td><td colspan="3">${info[6]}</td></tr></table>`;
}

/** En-tête du tableau (largeurs de colonnes en mm). */
function renderSheetTableHead(columns) {
  const widths = columns.map(([, width]) => html`<col style="width:${width}mm">`);
  const titles = columns.map(([title]) => html`<th>${title}</th>`);
  return html`<colgroup>${widths}</colgroup>\n<tr>${titles}</tr>`;
}

/**
 * Pied de page : sur la dernière, totaux et dérogations ; sur les autres, rappel de la sortie et n° de page.
 * Toujours la signature du DP.
 */
function renderSheetFooter(outing, page, pageCount) {
  const isLast = page === pageCount - 1;
  let left;
  if (isLast) {
    const { divers, groups } = sheetTotals(outing);
    const derogations = sheetDerogations(outing);
    const pageNumber = page ? ` — page ${page + 1}/${pageCount}` : '';
    const derogationList = derogations.length > 0 && html`<span class="derogations"><b>Dérogations du DP :</b> ${derogations.join(' · ')}</span>`;
    left = html`<span><b>Total plongeurs :</b> ${divers} · <b>Palanquées :</b> ${groups}${pageNumber}</span>${derogationList}`;
  } else {
    left = html`<span>Fiche de sécurité — ${formatDate(outing.date)} · ${outing.site} — page ${page + 1}/${pageCount}</span>`;
  }
  return html`<div class="sheet-footer">${left}<span class="sheet-signature"><b>Signature du DP :</b></span></div>`;
}

/** @returns {{content: SafeHtml, actions?: SafeHtml}} */
function renderSheetScreen() {
  const outing = currentOuting();
  if (!outing) return { content: html`<h2>Fiche de sécurité</h2><p class="muted">Aucune sortie.</p>` };

  const layout = currentSheetLayout();
  const isPortrait = layout === SHEET_LAYOUTS.portrait;
  const groupsByPage = paginateGroups(outing.pals, layout);
  const pageCount = groupsByPage.length;
  const columns = sheetColumns(layout, outing.pals);
  const tableHead = renderSheetTableHead(columns);
  const pages = groupsByPage.map((pageGroups, page) => {
    const groups = pageGroups.map(({ group, number }) => renderSheetGroup(group, number, columns));
    // .sheet-content : contenu de la page, tourné d'un quart de tour quand une fiche paysage est imprimée en portrait (voir app.css).
    return html`<section class="sheet-page"><div class="sheet-content">${!page && renderSheetHeader(outing, pageCount)}<table class="sheet-table">${tableHead}${groups}</table>
${renderSheetFooter(outing, page, pageCount)}</div></section>`;
  });

  const orientationLabels = Object.fromEntries(Object.entries(SHEET_LAYOUTS).map(([key, { label }]) => [key, label]));
  const options = html`<div class="row sheet-options"><span class="muted">Format de la fiche</span>${segmentedButtons(orientationLabels, isPortrait ? 'portrait' : 'paysage', 'data-sheet-orientation')}</div>`;
  // Format du papier à l'impression : la règle @page de app.css est en paysage ; celle-ci, plus loin dans la page, la remplace.
  const pageSize = isPortrait && html`<style>@page { size: A4 portrait; }</style>`;
  // PDF dessiné par l'appli (js/sheet-pdf.js) : bon format et rien d'ajouté, même sur téléphone. L'impression
  // par le navigateur reste dans le menu.
  const actions = html`<span class="spacer"></span><button class="primary" data-action="pdf" title="Fiche en PDF, prête à imprimer ou à envoyer">Imprimer / PDF</button>`;
  return { content: html`${options}${pageSize}<div id="safety-sheet" class="${isPortrait ? 'portrait' : ''}">${pages}</div>`, actions };
}
