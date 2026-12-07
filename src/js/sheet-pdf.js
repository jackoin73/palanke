// @ts-check
/**
 * Palanké — fiche de sécurité en PDF (bouton « Imprimer / PDF » de l'écran Fiche sécu).
 *
 * Le PDF est dessiné ici (js/pdf.js), pas imprimé par le navigateur : il est toujours au bon format
 * (A4 paysage ou portrait, comme choisi), sans l'adresse de la page ni la date ajoutées par l'impression,
 * et identique sur ordinateur, tablette et téléphone. Mise en page : la même que la fiche à l'écran
 * (colonnes, palanquées par page, texte des cases : voir js/views/sheet.js). Une fiche vierge, à remplir
 * à la main, est aussi proposée dans le menu de l'écran Fiche sécu.
 */

/** Marges de la page (mm) : la zone imprimée fait 281 × 194 mm en paysage, 194 × 281 mm en portrait. */
const PDF_SHEET_MARGIN = 8;

/** Hauteur d'une ligne de plongeur (mm), comme à l'écran. */
const PDF_SHEET_ROW_HEIGHT = 5.6;

/** Hauteur réservée au pied de page (mm) : totaux, dérogations, signature du DP. */
const PDF_SHEET_FOOTER_HEIGHT = 12;

/** Largeur de la case de signature du DP (mm). */
const PDF_SHEET_SIGNATURE_WIDTH = 80;

/** Tailles de texte (points) selon le format, comme à l'écran (voir #safety-sheet dans app.css). */
const PDF_SHEET_TEXT_SIZES = {
  paysage: { body: 8.5, head: 8, small: 7, title: 13 },
  portrait: { body: 7.5, head: 7, small: 7, title: 13 },
};

/** Gris (0 noir, 1 blanc) : traits fins des cases, fond de l'en-tête du tableau, fond de la ligne de l'encadrant. */
const PDF_SHEET_GRAYS = { cellBorder: 0.47, headFill: 0.93, leaderFill: 0.9 };

/** Pages d'une fiche vierge : 9 palanquées en paysage (4 + 5), 14 en portrait (7 + 7). */
const BLANK_SHEET_PAGES = 2;

/**
 * Sortie vide pour la fiche vierge : tous les renseignements restent à écrire à la main.
 * @returns {Outing}
 */
const blankSheetOuting = () => ({ id: '', date: '', site: '', n: '', prof: '', duree: '', dp: '', bateau: '', parts: {}, pals: [] });

/** Hauteur d'une ligne de texte (mm) pour une taille en points. */
const pdfLineHeight = (size) => (size / PT_PER_MM) * 1.2;

/**
 * Morceau de texte et son style (voir drawPdfSegments).
 * @typedef {[string, 'regular'|'bold'|'italic']} PdfSegment
 */

/**
 * Écrit à la suite des morceaux de texte de styles différents (nom en gras, prénom, fonction…),
 * raccourcis pour tenir dans la largeur.
 * @param {PdfPage} page
 * @param {PdfSegment[]} segments
 * @param {number} left mm
 * @param {number} baseline mm
 * @param {number} maxWidth mm
 * @param {number} size points
 */
function drawPdfSegments(page, segments, left, baseline, maxWidth, size) {
  let x = left;
  for (const [text, style] of segments) {
    const room = left + maxWidth - x;
    const fitted = fitPdfText(text, room, size, style);
    page.text(fitted, x, baseline, { size, style });
    x += pdfTextWidth(fitted, size, style);
    if (fitted !== text) return; // plus de place
  }
}

/**
 * En-tête de la première page : titre, numéro de page, renseignements de la sortie.
 * @returns {number} position (mm depuis le haut) sous l'en-tête
 */
function drawPdfSheetHeader(page, outing, area, sizes, pageCount) {
  const { left, top, width } = area;
  page.text(`Fiche de sécurité — ${state.club || 'Club'}`, left, top + 4.6, { size: sizes.title, style: 'bold' });
  const pageLabel = `Page 1/${pageCount}`;
  page.text(pageLabel, left + width - pdfTextWidth(pageLabel, sizes.body), top + 4.6, { size: sizes.body });

  const info = sheetOutingInfo(outing);
  const cellWidth = width / 5;
  const firstRow = top + 10;
  const secondRow = firstRow + 4.6;
  /** Case « Libellé : valeur » ; `span` : nombre de cinquièmes de la largeur occupés. */
  const drawInfo = ([label, value], column, baseline, span = 1) =>
    drawPdfSegments(page, [[`${label} : `, 'bold'], [value, 'regular']], left + 1.5 + column * cellWidth, baseline, span * cellWidth - 3, sizes.body);
  info.slice(0, 5).forEach((item, column) => drawInfo(item, column, firstRow));
  drawInfo(info[5], 0, secondRow, 2);
  drawInfo(info[6], 2, secondRow, 3);
  return secondRow + 3.5;
}

/**
 * En-tête du tableau : titres des colonnes, coupés sur plusieurs lignes si besoin.
 * @returns {number} position sous l'en-tête du tableau
 */
function drawPdfTableHead(page, columns, left, top, sizes) {
  // Taille du titre de chaque colonne : réduite si un mot ne tient pas dans la colonne (« Immersion »).
  const titleSizes = columns.map(([title, width]) => {
    const longestWord = Math.max(...title.split(' ').map((word) => pdfTextWidth(word, sizes.head, 'bold')));
    return Math.min(sizes.head, (0.97 * sizes.head * (width - 2)) / longestWord); // 0,97 : marge d'arrondi
  });
  const titleLines = columns.map(([title, width], index) => wrapPdfText(title, width - 2, titleSizes[index], 'bold'));
  const lineHeight = pdfLineHeight(sizes.head);
  const height = Math.max(6, Math.max(...titleLines.map((lines) => lines.length)) * lineHeight + 2);
  const tableWidth = columns.reduce((sum, [, width]) => sum + width, 0);
  page.fillRect(left, top, tableWidth, height, PDF_SHEET_GRAYS.headFill);
  let x = left;
  columns.forEach(([, width], index) => {
    titleLines[index].forEach((line, lineIndex) => page.text(line, x + 1, top + 1 + lineHeight * (lineIndex + 0.8), { size: titleSizes[index], style: 'bold' }));
    page.line(x, top, x, top + height, { width: 0.3 });
    x += width;
  });
  page.line(x, top, x, top + height, { width: 0.3 });
  page.line(left, top, x, top, { width: 0.3 });
  page.line(left, top + height, x, top + height, { width: 0.3 });
  return top + height;
}

/**
 * Case du numéro de palanquée : « P1 », sa nature et la remarque du DP (coupée à la hauteur de la case).
 */
function drawPdfNumberCell(page, group, number, left, top, width, height, sizes) {
  page.text(`P${number}`, left + 1.2, top + 3.6, { size: sizes.body, style: 'bold' });
  if (!group) return;
  const smallLine = pdfLineHeight(sizes.small);
  page.text(fitPdfText(GROUP_KIND_LABELS[groupKind(group)], width - 2.4, sizes.small), left + 1.2, top + 3.6 + smallLine, { size: sizes.small });
  if (!group.rq) return;
  const remarkTop = top + 3.6 + smallLine * 2 + 0.6;
  const maxLines = Math.max(0, Math.floor((top + height - 1 - remarkTop) / smallLine) + 1);
  const lines = wrapPdfText(group.rq, width - 2.4, sizes.small, 'italic');
  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines && shown.length) shown[shown.length - 1] = fitPdfText(shown.at(-1) + ' …', width - 2.4, sizes.small, 'italic');
  shown.forEach((line, index) => page.text(line, left + 1.2, remarkTop + index * smallLine, { size: sizes.small, style: 'italic' }));
}

/**
 * Une palanquée (ou un emplacement vierge) : ses lignes de plongeurs et ses cases communes.
 * @returns {number} position sous la palanquée
 */
function drawPdfSheetGroup(page, group, number, columns, left, top, sizes) {
  const lines = sheetGroupLines(group);
  const height = lines.length * PDF_SHEET_ROW_HEIGHT;
  const [numberWidth, nameWidth, levelWidth] = columns.map(([, width]) => width);
  const diverLeft = left + numberWidth;
  const diverWidth = nameWidth + levelWidth;
  const tableWidth = columns.reduce((sum, [, width]) => sum + width, 0);
  const thin = { width: 0.2, gray: PDF_SHEET_GRAYS.cellBorder };

  lines.forEach(({ diver, role }, index) => {
    const rowTop = top + index * PDF_SHEET_ROW_HEIGHT;
    const baseline = rowTop + PDF_SHEET_ROW_HEIGHT / 2 + sizes.body / PT_PER_MM / 2.8;
    const isLeader = !!role;
    if (isLeader) page.fillRect(diverLeft, rowTop, diverWidth, PDF_SHEET_ROW_HEIGHT, PDF_SHEET_GRAYS.leaderFill);
    if (diver) {
      const style = isLeader ? 'bold' : 'regular';
      /** @type {PdfSegment[]} */
      const name = [[diver.nom.toUpperCase(), 'bold'], [` ${diver.prenom}`, style]];
      if (role) name.push([` · ${role}`, 'regular']);
      drawPdfSegments(page, name, diverLeft + 1.2, baseline, nameWidth - 2.4, sizes.body);
      page.text(fitPdfText(sheetLevelText(diver), levelWidth - 2.4, sizes.body, style), diverLeft + nameWidth + 1.2, baseline, { size: sizes.body, style });
    }
    if (index) page.line(diverLeft, rowTop, diverLeft + diverWidth, rowTop, thin);
    if (isLeader) page.line(diverLeft, rowTop + PDF_SHEET_ROW_HEIGHT, diverLeft + diverWidth, rowTop + PDF_SHEET_ROW_HEIGHT, { width: 0.5 });
  });

  drawPdfNumberCell(page, group, number, left, top, numberWidth, height, sizes);

  // Cases communes (prévu, heures, réalisé…) : leurs lignes de texte en haut de la case.
  let x = left + numberWidth + nameWidth + levelWidth;
  columns.slice(DIVER_COLUMN_COUNT).forEach(([, width, cell]) => {
    GROUP_CELLS[cell](group).forEach((text, index) => {
      page.text(fitPdfText(text, width - 2.4, sizes.body), x + 1.2, top + 0.8 + pdfLineHeight(sizes.body) * (index + 0.8), { size: sizes.body });
    });
    x += width;
  });

  // Traits verticaux entre les colonnes, trait épais en haut de la palanquée, trait fin en bas.
  let columnX = left;
  columns.forEach(([, width]) => {
    page.line(columnX, top, columnX, top + height, thin);
    columnX += width;
  });
  page.line(columnX, top, columnX, top + height, thin);
  page.line(left, top, left + tableWidth, top, { width: 0.5 });
  page.line(left, top + height, left + tableWidth, top + height, thin);
  return top + height;
}

/**
 * Pied de page : sur la dernière, totaux et dérogations ; sur les autres, rappel de la sortie. Toujours la
 * case de signature du DP.
 */
function drawPdfSheetFooter(page, outing, area, sizes, pageIndex, pageCount, tableBottom, isBlank) {
  const { left, width } = area;
  const bottom = area.top + area.height;
  const textWidth = width - PDF_SHEET_SIGNATURE_WIDTH - 6;
  const pageNumber = `page ${pageIndex + 1}/${pageCount}`;

  /**
   * Lignes du pied : morceaux de texte et taille (les dérogations en plus petit, comme à l'écran).
   * @type {Array<{segments: PdfSegment[], size: number}>}
   */
  const lines = [];
  if (pageIndex === pageCount - 1) {
    // Fiche vierge : totaux laissés en blanc, à écrire à la main.
    const { divers, groups } = isBlank ? { divers: '        ', groups: '        ' } : sheetTotals(outing);
    /** @type {PdfSegment[]} */
    const totals = [['Total plongeurs : ', 'bold'], [`${divers} · `, 'regular'], ['Palanquées : ', 'bold'], [`${groups}${pageIndex ? ` — ${pageNumber}` : ''}`, 'regular']];
    lines.push({ segments: totals, size: sizes.body });
    const derogations = sheetDerogations(outing);
    if (derogations.length) {
      const label = 'Dérogations du DP :';
      wrapPdfText(`${label} ${derogations.join(' · ')}`, textWidth, sizes.small).forEach((line, index) => {
        /** @type {PdfSegment[]} */
        const segments = index ? [[line, 'regular']] : [[label, 'bold'], [line.slice(label.length), 'regular']];
        lines.push({ segments, size: sizes.small });
      });
    }
  } else {
    const outingRecall = [formatDate(outing.date), outing.site].filter(Boolean).join(' · ');
    const recall = ['Fiche de sécurité', outingRecall, pageNumber].filter(Boolean).join(' — ');
    lines.push({ segments: [[recall, 'regular']], size: sizes.body });
  }

  // Le pied commence à 12 mm du bas, ou plus haut si les dérogations sont nombreuses (sans chevaucher le tableau) ;
  // ce qui ne tient pas avant le bas de la page est laissé de côté.
  const linesHeight = lines.reduce((sum, { size }) => sum + pdfLineHeight(size), 0);
  const footerTop = Math.max(tableBottom + 2, Math.min(bottom - PDF_SHEET_FOOTER_HEIGHT, bottom - linesHeight - 2));
  let baseline = footerTop + 3.5;
  for (const { segments, size } of lines) {
    if (baseline > bottom) break;
    drawPdfSegments(page, segments, left, baseline, textWidth, size);
    baseline += pdfLineHeight(size);
  }

  const signatureLeft = left + width - PDF_SHEET_SIGNATURE_WIDTH;
  page.line(signatureLeft, footerTop, signatureLeft, bottom, { width: 0.2, gray: PDF_SHEET_GRAYS.cellBorder });
  page.text('Signature du DP :', signatureLeft + 2, footerTop + 3.5, { size: sizes.body, style: 'bold' });
}

/**
 * Dessine la fiche de sécurité d'une sortie, ou une fiche vierge à remplir à la main.
 * @param {?Outing} outing null : fiche vierge (seul le club est écrit ; BLANK_SHEET_PAGES pages de palanquées vierges)
 * @returns {PdfDocument}
 */
function buildSafetySheetPdf(outing) {
  const isBlank = !outing;
  if (isBlank) outing = blankSheetOuting();
  const layout = currentSheetLayout();
  const isPortrait = layout === SHEET_LAYOUTS.portrait;
  const sizes = PDF_SHEET_TEXT_SIZES[isPortrait ? 'portrait' : 'paysage'];
  const [pageWidth, pageHeight] = isPortrait ? [210, 297] : [297, 210];
  const area = { left: PDF_SHEET_MARGIN, top: PDF_SHEET_MARGIN, width: pageWidth - 2 * PDF_SHEET_MARGIN, height: pageHeight - 2 * PDF_SHEET_MARGIN };
  const columns = sheetColumns(layout, outing.pals);
  const groupsByPage = paginateGroups(outing.pals, layout, isBlank ? BLANK_SHEET_PAGES : 1);

  const pdf = new PdfDocument({ title: isBlank ? 'Fiche de sécurité vierge' : `Fiche de sécurité ${outingDescription(outing)}` });
  groupsByPage.forEach((pageGroups, pageIndex) => {
    const page = pdf.addPage(pageWidth, pageHeight);
    let top = pageIndex ? area.top : drawPdfSheetHeader(page, outing, area, sizes, groupsByPage.length);
    top = drawPdfTableHead(page, columns, area.left, top + 1, sizes);
    pageGroups.forEach(({ group, number }) => {
      top = drawPdfSheetGroup(page, group, number, columns, area.left, top, sizes);
    });
    drawPdfSheetFooter(page, outing, area, sizes, pageIndex, groupsByPage.length, top, isBlank);
  });
  return pdf;
}

/**
 * Crée le PDF de la fiche de sécurité et le donne à l'utilisateur : menu de partage sur téléphone et tablette
 * (imprimer, enregistrer, envoyer), téléchargement ailleurs.
 * @param {Outing} outing
 */
function exportSafetySheetPdf(outing) {
  const bytes = buildSafetySheetPdf(outing).toBytes();
  const fileName = `fiche-securite-${outing.date}-${fileNamePart(outing.site || 'sortie')}-p${outing.n}.pdf`;
  shareOrDownloadFile(new File([bytes], fileName, { type: 'application/pdf' }), `Fiche de sécurité ${outingDescription(outing)}`);
}

/**
 * Crée une fiche de sécurité vierge (au format choisi, avec le nom du club), pour la remplir à la main.
 */
function exportBlankSafetySheetPdf() {
  const bytes = buildSafetySheetPdf(null).toBytes();
  shareOrDownloadFile(new File([bytes], 'fiche-securite-vierge.pdf', { type: 'application/pdf' }), 'Fiche de sécurité vierge');
}
