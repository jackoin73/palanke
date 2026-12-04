/**
 * Palanké — écran « Fiche sécu » : fiche de sécurité imprimable (PDF via l'impression du navigateur).
 *
 * Pages A4 de taille fixe, en paysage ou en portrait au choix (voir SHEET_LAYOUTS) : quelques palanquées
 * sur la 1re page (sous l'en-tête), davantage sur les suivantes (sans en-tête). Chaque palanquée occupe
 * toujours 6 lignes (encadrant + 4 + plongeur supplémentaire) et les dernières pages sont complétées par des
 * palanquées vierges : la fiche peut être imprimée avant la plongée et complétée à la main.
 */

/** Lignes par palanquée. */
const ROWS_PER_GROUP = 6;

/** Fonction de l'encadrant selon la nature de la palanquée. */
const LEADER_ROLES = { PE: 'Guide', ENS: 'Moniteur', BAP: 'Enseignant' };
/** Fonction des autres plongeurs selon la nature de la palanquée. */
const MEMBER_ROLES = { PA: 'Autonome', BAP: 'Baptisé', ENS: 'Élève', PE: '' };

/**
 * Cellules communes à une palanquée (gaz, prévu, réalisé…), selon la colonne.
 * Chacune reçoit la palanquée (absente pour un emplacement vierge) et `value(brut, unité)`,
 * qui renvoie la valeur saisie suivie de son unité, ou rien (pour écrire à la main).
 */
const GROUP_CELLS = {
  gas: (group) => (group ? (+group.gaz > 21 ? 'Nx ' + group.gaz : 'Air') : ''),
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

/** Colonnes propres à chaque plongeur (une cellule par ligne). */
const DIVER_COLUMN_COUNT = 4;

/**
 * Mises en page de la fiche. Largeur des colonnes en mm : le total tient dans la largeur imprimable
 * (marges de 8 mm) : 281 mm en paysage, 194 mm en portrait. Les colonnes après les 4 premières
 * (n°, plongeur, niveau, fonction) sont des cellules de palanquée (clé de GROUP_CELLS).
 */
const SHEET_LAYOUTS = {
  paysage: {
    label: 'Paysage',
    groupsOnFirstPage: 4,
    groupsOnOtherPages: 5,
    columns: [
      ['N°', 17], ['Plongeur', 52], ['Niveau · aptitudes', 50], ['Fonction', 19], ['Gaz', 12, 'gas'], ['Prévu', 16, 'planned'],
      ['Immersion', 16, 'immersion'], ['Sortie', 16, 'exit'], ['Prof. réelle', 15, 'realDepth'], ['Durée réelle', 15, 'realDuration'],
      ['Paliers', 30, 'stops'], ['Visa', 13, 'visa'],
    ],
  },
  portrait: {
    label: 'Portrait',
    groupsOnFirstPage: 7,
    groupsOnOtherPages: 7,
    columns: [
      ['N°', 16], ['Plongeur', 41], ['Niveau · aptitudes', 39], ['Fonction', 17], ['Gaz', 10, 'gas'], ['Prévu', 14, 'planned'],
      ['Immersion / sortie', 16, 'times'], ['Réalisé', 15, 'done'], ['Paliers', 15, 'stops'], ['Visa', 11, 'visa'],
    ],
  },
};

/** Mise en page choisie (paysage par défaut). */
const currentSheetLayout = () => SHEET_LAYOUTS[state.sheetOrientation] || SHEET_LAYOUTS.paysage;

/** Nombre de pages nécessaires pour `groupCount` palanquées (au moins une). */
const sheetPageCount = (groupCount, layout) =>
  1 + Math.max(0, Math.ceil((groupCount - layout.groupsOnFirstPage) / layout.groupsOnOtherPages));
/** Index de la première palanquée de la page (0 = première page). */
const firstGroupOnPage = (page, layout) => (page ? layout.groupsOnFirstPage + (page - 1) * layout.groupsOnOtherPages : 0);
/** Nombre d'emplacements de palanquée sur la page. */
const groupsOnPage = (page, layout) => (page ? layout.groupsOnOtherPages : layout.groupsOnFirstPage);

/** Cellules « plongeur » d'une ligne (vides pour une ligne libre). */
function sheetDiverCells(diver, role) {
  if (!diver) return '<td></td><td></td><td></td>';
  return `<td><b>${escapeHtml(diver.nom.toUpperCase())}</b> ${escapeHtml(diver.prenom)}</td><td>${DISPLAY_LEVEL_LABELS[displayLevel(diver)]} · ${aptitudeSummary(diver)}</td><td>${role}</td>`;
}

/**
 * Lignes d'une palanquée (ou d'un emplacement vierge si `group` est absent).
 * Les cellules communes à la palanquée (n°, gaz, prévu, réalisé…) s'étendent sur toutes ses lignes.
 * @param {Group|undefined} group
 * @param {number} number numéro affiché (P1, P2…)
 * @param {object} layout mise en page (SHEET_LAYOUTS)
 */
function renderSheetGroup(group, number, layout) {
  const kind = group && groupKind(group);
  const lines = group
    ? [group.g ? [findDiver(group.g), LEADER_ROLES[kind]] : null, ...group.m.map((id) => [findDiver(id), MEMBER_ROLES[kind]])].filter(Boolean)
    : [];
  while (lines.length < ROWS_PER_GROUP) lines.push([null, '']);

  /** Valeur saisie suivie de son unité, ou vide (pour écrire à la main). */
  const value = (raw, unit = '') => (group && raw !== '' && raw != null ? escapeHtml(raw) + unit : '');
  const span = `rowspan="${lines.length}"`;

  const groupCells = layout.columns
    .slice(DIVER_COLUMN_COUNT)
    .map(([, , cell]) => `<td ${span}>${GROUP_CELLS[cell](group, value)}</td>`)
    .join('');

  return lines
    .map(([diver, role], index) => {
      if (index) return `<tr class="">${sheetDiverCells(diver, role)}\n</tr>`;
      const numberCell = `<td ${span} class="group-cell"><b>P${number}</b><br><small>${group ? GROUP_KIND_LABELS[kind] : ''}</small></td>`;
      return `<tr class="group-start">${numberCell}${sheetDiverCells(diver, role)}\n${groupCells}</tr>`;
    })
    .join('');
}

/** En-tête de la première page : club, date, site, DP, paramètres de la sortie. */
function renderSheetHeader(outing, pageCount) {
  const director = findDiver(outing.dp);
  const directorText = director
    ? `${escapeHtml(director.nom.toUpperCase() + ' ' + director.prenom)} – ${DISPLAY_LEVEL_LABELS[displayLevel(director)]}${outing.dpS ? ' (surface)' : ''}`
    : '';
  return `<div class="sheet-header"><b class="sheet-title">Fiche de sécurité — ${escapeHtml(state.club || 'Club')}</b><span>Page 1/${pageCount}</span></div>
<table class="sheet-info"><tr><td><b>Date :</b> ${formatDate(outing.date)}</td><td><b>Site :</b> ${escapeHtml(outing.site)}</td><td><b>Plongée n° :</b> ${escapeHtml(outing.n)}</td><td><b>Prof. max du site :</b> ${escapeHtml(outing.prof)} m</td><td><b>Durée de référence :</b> ${escapeHtml(outing.duree ?? DEFAULT_DURATION)} min</td></tr>
<tr><td colspan="2"><b>Directeur de plongée :</b> ${directorText}</td><td colspan="3"><b>Bateau / lieu :</b> ${escapeHtml(outing.bateau)}</td></tr></table>`;
}

/** En-tête du tableau (largeurs de colonnes en mm). */
function renderSheetTableHead(layout) {
  const widths = layout.columns.map(([, width]) => `<col style="width:${width}mm">`).join('');
  const titles = layout.columns.map(([title]) => `<th>${title}</th>`).join('');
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
    left = `<span>Fiche de sécurité — ${formatDate(outing.date)} · ${escapeHtml(outing.site)} — page ${page + 1}/${pageCount}</span>`;
  }
  return `<div class="sheet-footer">${left}<span class="sheet-signature"><b>Signature du DP :</b></span></div>`;
}

/** @returns {{content: string, actions?: string}} */
function renderSheetScreen() {
  const outing = currentOuting();
  if (!outing) return { content: '<h2>Fiche de sécurité</h2><p class="muted">Aucune sortie.</p>' };

  const layout = currentSheetLayout();
  const isPortrait = layout === SHEET_LAYOUTS.portrait;
  const pageCount = sheetPageCount(outing.pals.length, layout);
  const tableHead = renderSheetTableHead(layout);
  const pages = Array.from({ length: pageCount }, (_, page) => {
    const first = firstGroupOnPage(page, layout);
    const groups = Array.from({ length: groupsOnPage(page, layout) }, (_, slot) =>
      renderSheetGroup(outing.pals[first + slot], first + slot + 1, layout),
    );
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
