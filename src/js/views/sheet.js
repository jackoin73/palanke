/**
 * Palanké — écran « Fiche sécu » : fiche de sécurité imprimable (PDF via l'impression du navigateur).
 *
 * Pages A4 paysage de taille fixe : 4 palanquées sur la 1re page (sous l'en-tête), 5 sur les suivantes
 * (sans en-tête). Chaque palanquée occupe toujours 6 lignes (encadrant + 4 + plongeur supplémentaire)
 * et les dernières pages sont complétées par des palanquées vierges : la fiche peut être imprimée avant
 * la plongée et complétée à la main.
 */

/** Palanquées sur la première page (sous l'en-tête). */
const GROUPS_ON_FIRST_PAGE = 4;
/** Palanquées sur chacune des pages suivantes. */
const GROUPS_ON_OTHER_PAGES = 5;
/** Lignes par palanquée. */
const ROWS_PER_GROUP = 6;

/** Fonction de l'encadrant selon la nature de la palanquée. */
const LEADER_ROLES = { PE: 'Guide', ENS: 'Moniteur', BAP: 'Enseignant' };
/** Fonction des autres plongeurs selon la nature de la palanquée. */
const MEMBER_ROLES = { PA: 'Autonome', BAP: 'Baptisé', ENS: 'Élève', PE: '' };

/** Largeur des colonnes (mm) : le total tient dans les 281 mm imprimables d'une page A4 paysage. */
const SHEET_COLUMNS = [
  ['N°', 17], ['Plongeur', 52], ['Niveau · aptitudes', 50], ['Fonction', 19], ['Gaz', 12], ['Prévu', 16],
  ['Immersion', 16], ['Sortie', 16], ['Prof. réelle', 15], ['Durée réelle', 15], ['Paliers', 30], ['Visa', 13],
];

/** Nombre de pages nécessaires pour `groupCount` palanquées (au moins une). */
const sheetPageCount = (groupCount) => 1 + Math.max(0, Math.ceil((groupCount - GROUPS_ON_FIRST_PAGE) / GROUPS_ON_OTHER_PAGES));
/** Index de la première palanquée de la page (0 = première page). */
const firstGroupOnPage = (page) => (page ? GROUPS_ON_FIRST_PAGE + (page - 1) * GROUPS_ON_OTHER_PAGES : 0);
/** Nombre d'emplacements de palanquée sur la page. */
const groupsOnPage = (page) => (page ? GROUPS_ON_OTHER_PAGES : GROUPS_ON_FIRST_PAGE);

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
 */
function renderSheetGroup(group, number) {
  const kind = group && groupKind(group);
  const lines = group
    ? [group.g ? [findDiver(group.g), LEADER_ROLES[kind]] : null, ...group.m.map((id) => [findDiver(id), MEMBER_ROLES[kind]])].filter(Boolean)
    : [];
  while (lines.length < ROWS_PER_GROUP) lines.push([null, '']);

  /** Valeur saisie suivie de son unité, ou vide (pour écrire à la main). */
  const value = (raw, unit = '') => (group && raw !== '' && raw != null ? escapeHtml(raw) + unit : '');
  const span = `rowspan="${lines.length}"`;

  const groupCells =
    `<td ${span}>${group ? (+group.gaz > 21 ? 'Nx ' + group.gaz : 'Air') : ''}</td>` +
    `<td ${span}>${group ? `${value(group.pp, ' m')}<br>${value(group.dp, ' min')}` : ''}</td>` +
    `<td ${span}>${value(group?.hi)}</td><td ${span}>${value(group?.hs)}</td>` +
    `<td ${span}>${value(group?.pr, ' m')}</td><td ${span}>${value(group?.dr, ' min')}</td>` +
    `<td ${span}>${value(group?.pl)}</td><td ${span}></td>`;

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
<tr><td colspan="2"><b>Directeur de plongée :</b> ${directorText}</td><td colspan="3"><b>Bateau / lieu :</b> ${escapeHtml(outing.bateau)}</td></tr><tr><td colspan="5"><b>Moyens de secours :</b> ${escapeHtml(outing.secours)}</td></tr></table>`;
}

/** En-tête du tableau (largeurs de colonnes en mm). */
function renderSheetTableHead() {
  const widths = SHEET_COLUMNS.map(([, width]) => `<col style="width:${width}mm">`).join('');
  const titles = SHEET_COLUMNS.map(([title]) => `<th>${title}</th>`).join('');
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
  return `<div class="sheet-footer">${left}<span><b>Signature du DP :</b></span></div>`;
}

/** @returns {{content: string, actions?: string}} */
function renderSheetScreen() {
  const outing = currentOuting();
  if (!outing) return { content: '<h2>Fiche de sécurité</h2><p class="muted">Aucune sortie.</p>' };

  const pageCount = sheetPageCount(outing.pals.length);
  const tableHead = renderSheetTableHead();
  const pages = Array.from({ length: pageCount }, (_, page) => {
    const first = firstGroupOnPage(page);
    const groups = Array.from({ length: groupsOnPage(page) }, (_, slot) => renderSheetGroup(outing.pals[first + slot], first + slot + 1));
    return `<section class="sheet-page">${page ? '' : renderSheetHeader(outing, pageCount)}<table class="sheet-table">${tableHead}${groups.join('')}</table>
${renderSheetFooter(outing, page, pageCount)}</section>`;
  });

  const actions =
    `<span class="muted">${pageCount} page(s) A4 paysage, ${GROUPS_ON_FIRST_PAGE} palanquées sur la 1re page puis ${GROUPS_ON_OTHER_PAGES} par page — imprimable avant la plongée, à compléter à la main</span>` +
    `<span class="spacer"></span><button class="primary" data-action="print">Imprimer / PDF</button>`;
  return { content: `<div id="safety-sheet">${pages.join('')}</div>`, actions };
}
