// @ts-check
/**
 * Palanké — petit générateur de PDF, sans dépendance : texte, traits et rectangles sur des pages de taille fixe.
 *
 * Sert à la fiche de sécurité (js/sheet-pdf.js) : un vrai PDF A4, au bon format (paysage ou portrait),
 * sans l'adresse de la page ni les en-têtes ajoutés par l'impression du navigateur.
 *
 * Polices : les polices standard du PDF (Helvetica, Helvetica-Bold, Helvetica-Oblique), connues de tout lecteur
 * de PDF : rien à intégrer. Elles s'écrivent en encodage WinAnsi (Windows-1252), qui couvre le français ;
 * les rares caractères hors de cet encodage sont remplacés (voir PDF_CHARACTER_REPLACEMENTS).
 *
 * Coordonnées : en millimètres, depuis le coin en haut à gauche de la page (le PDF compte en points,
 * depuis le bas : la conversion est faite ici).
 */

/** Points PDF par millimètre (1 pt = 1/72 pouce). */
const PT_PER_MM = 72 / 25.4;

/** Polices utilisées : style → [nom de la ressource dans le PDF, police standard, police des largeurs]. */
const PDF_FONTS = {
  regular: ['F1', 'Helvetica', 'Helvetica'],
  bold: ['F2', 'Helvetica-Bold', 'Helvetica-Bold'],
  italic: ['F3', 'Helvetica-Oblique', 'Helvetica'],
};

/**
 * Caractères Unicode de l'encodage WinAnsi placés entre 128 et 159 (ailleurs, le code est celui de l'Unicode).
 * @type {Object<string, number>}
 */
const WIN_ANSI_SPECIAL_CODES = {
  '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89,
  'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95,
  '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f,
};

/** Remplacement des caractères absents de l'encodage WinAnsi qu'on peut rencontrer dans l'appli. */
const PDF_CHARACTER_REPLACEMENTS = {
  '₂': '2', '→': '->', '★': '*', '✖': 'x', '✔': 'v', '≤': '<=', '≥': '>=', ' ': ' ', ' ': ' ',
};

/**
 * Convertit un texte en codes WinAnsi (une chaîne dont chaque caractère est un octet de 0 à 255).
 * Les caractères de contrôle deviennent des espaces, ceux qui n'ont pas d'équivalent un « ? ».
 * @param {*} text
 * @returns {string}
 */
function toWinAnsi(text) {
  let result = '';
  for (const char of String(text ?? '').normalize('NFC')) {
    const code = char.codePointAt(0);
    if (char in WIN_ANSI_SPECIAL_CODES) result += String.fromCharCode(WIN_ANSI_SPECIAL_CODES[char]);
    else if (char in PDF_CHARACTER_REPLACEMENTS) result += PDF_CHARACTER_REPLACEMENTS[char];
    else if (code < 32) result += ' ';
    else if ((code >= 32 && code < 127) || (code >= 160 && code <= 255)) result += char;
    else result += '?';
  }
  return result;
}

/**
 * Largeur d'un texte (en mm) dans une police et une taille données.
 * @param {string} text
 * @param {number} size taille en points
 * @param {'regular'|'bold'|'italic'} [style]
 * @returns {number}
 */
function pdfTextWidth(text, size, style = 'regular') {
  const widths = PDF_FONT_WIDTHS[PDF_FONTS[style][2]];
  let thousandths = 0;
  for (const char of toWinAnsi(text)) thousandths += widths[char.charCodeAt(0) - PDF_FIRST_CHAR_CODE] || 0;
  return (thousandths / 1000) * size / PT_PER_MM;
}

/**
 * Raccourcit un texte (avec « … ») pour qu'il tienne dans une largeur.
 * @param {string} text
 * @param {number} maxWidth mm
 * @param {number} size points
 * @param {'regular'|'bold'|'italic'} [style]
 * @returns {string}
 */
function fitPdfText(text, maxWidth, size, style = 'regular') {
  if (pdfTextWidth(text, size, style) <= maxWidth) return text;
  let shortened = String(text);
  while (shortened && pdfTextWidth(shortened + '…', size, style) > maxWidth) shortened = shortened.slice(0, -1);
  return shortened ? shortened.trimEnd() + '…' : '';
}

/**
 * Coupe un texte en lignes qui tiennent dans une largeur (entre les mots ; un mot trop long est coupé).
 * @param {string} text
 * @param {number} maxWidth mm
 * @param {number} size points
 * @param {'regular'|'bold'|'italic'} [style]
 * @returns {string[]}
 */
function wrapPdfText(text, maxWidth, size, style = 'regular') {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (pdfTextWidth(candidate, size, style) <= maxWidth) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    // Mot plus long que la ligne : coupé en morceaux.
    let rest = word;
    while (pdfTextWidth(rest, size, style) > maxWidth && rest.length > 1) {
      let cut = rest.length - 1;
      while (cut > 1 && pdfTextWidth(rest.slice(0, cut), size, style) > maxWidth) cut--;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    line = rest;
  }
  if (line) lines.push(line);
  return lines;
}

/** Nombre écrit dans le PDF : au plus deux décimales, sans zéros inutiles. */
const pdfNumber = (value) => String(Math.round(value * 100) / 100);

/** Texte entre parenthèses pour le PDF : ( ) et \ précédés d'une barre oblique inverse. */
const pdfString = (text) => '(' + toWinAnsi(text).replace(/[\\()]/g, (char) => '\\' + char) + ')';

/**
 * Une page : liste des instructions de dessin du PDF (son « flux de contenu »).
 */
class PdfPage {
  /**
   * @param {number} width mm
   * @param {number} height mm
   */
  constructor(width, height) {
    this.width = width;
    this.height = height;
    /** @type {string[]} */
    this.operations = [];
  }

  /** Abscisse PDF (points) d'une position en mm depuis la gauche. */
  x(mm) {
    return pdfNumber(mm * PT_PER_MM);
  }

  /** Ordonnée PDF (points, depuis le bas) d'une position en mm depuis le haut. */
  y(mm) {
    return pdfNumber((this.height - mm) * PT_PER_MM);
  }

  /**
   * Écrit un texte sur une ligne.
   * @param {string} text
   * @param {number} left mm
   * @param {number} baseline mm depuis le haut (ligne de base du texte)
   * @param {{size: number, style?: 'regular'|'bold'|'italic', gray?: number}} options gray : 0 noir, 1 blanc
   */
  text(text, left, baseline, { size, style = 'regular', gray = 0 }) {
    if (!String(text ?? '')) return;
    this.operations.push(
      `BT ${pdfNumber(gray)} g /${PDF_FONTS[style][0]} ${pdfNumber(size)} Tf ${this.x(left)} ${this.y(baseline)} Td ${pdfString(text)} Tj ET`,
    );
  }

  /**
   * Trace un trait.
   * @param {number} x1 mm
   * @param {number} y1 mm
   * @param {number} x2 mm
   * @param {number} y2 mm
   * @param {{width?: number, gray?: number}} [options] width : épaisseur en mm
   */
  line(x1, y1, x2, y2, { width = 0.2, gray = 0 } = {}) {
    this.operations.push(
      `${pdfNumber(gray)} G ${pdfNumber(width * PT_PER_MM)} w ${this.x(x1)} ${this.y(y1)} m ${this.x(x2)} ${this.y(y2)} l S`,
    );
  }

  /**
   * Remplit un rectangle.
   * @param {number} left mm
   * @param {number} top mm
   * @param {number} width mm
   * @param {number} height mm
   * @param {number} gray 0 noir, 1 blanc
   */
  fillRect(left, top, width, height, gray) {
    this.operations.push(
      `${pdfNumber(gray)} g ${this.x(left)} ${this.y(top + height)} ${pdfNumber(width * PT_PER_MM)} ${pdfNumber(height * PT_PER_MM)} re f`,
    );
  }

  /** Flux de contenu de la page. */
  content() {
    return this.operations.join('\n');
  }
}

/**
 * Document PDF : des pages, puis `toBytes()` pour obtenir le fichier.
 */
class PdfDocument {
  /** @param {{title?: string}} [info] titre du document (affiché par le lecteur de PDF) */
  constructor({ title = '' } = {}) {
    this.title = title;
    /** @type {PdfPage[]} */
    this.pages = [];
  }

  /**
   * Ajoute une page.
   * @param {number} width mm (A4 : 210 × 297)
   * @param {number} height mm
   * @returns {PdfPage}
   */
  addPage(width, height) {
    const page = new PdfPage(width, height);
    this.pages.push(page);
    return page;
  }

  /**
   * Écrit le fichier PDF (version 1.4, sans compression : quelques dizaines de Ko pour une fiche).
   * Objets : 1 catalogue, 2 liste des pages, 3 à 5 polices, 6 renseignements, puis page et contenu de chaque page.
   * @returns {Uint8Array<ArrayBuffer>}
   */
  toBytes() {
    const objects = [];
    const pageIds = this.pages.map((page, index) => 7 + index * 2);
    objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${this.pages.length} >>`;
    Object.values(PDF_FONTS).forEach(([, baseFont], index) => {
      objects[3 + index] = `<< /Type /Font /Subtype /Type1 /BaseFont /${baseFont} /Encoding /WinAnsiEncoding >>`;
    });
    objects[6] = `<< /Title ${pdfString(this.title)} /Producer (Palank\\351) >>`;
    const fontResources = Object.values(PDF_FONTS).map(([name], index) => `/${name} ${3 + index} 0 R`).join(' ');
    this.pages.forEach((page, index) => {
      const pageId = pageIds[index];
      const content = page.content();
      objects[pageId] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pdfNumber(page.width * PT_PER_MM)} ${pdfNumber(page.height * PT_PER_MM)}] ` +
        `/Resources << /Font << ${fontResources} >> >> /Contents ${pageId + 1} 0 R >>`;
      objects[pageId + 1] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
    });

    // Chaque caractère du texte produit est un octet (WinAnsi) : la position d'un objet est la longueur du texte qui précède.
    let file = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; // 2e ligne : octets > 127, pour que le fichier soit traité comme binaire
    const offsets = [];
    for (let id = 1; id < objects.length; id++) {
      offsets[id] = file.length;
      file += `${id} 0 obj\n${objects[id]}\nendobj\n`;
    }
    const xrefOffset = file.length;
    file += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let id = 1; id < objects.length; id++) file += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
    file += `trailer\n<< /Size ${objects.length} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

    const bytes = new Uint8Array(file.length);
    for (let index = 0; index < file.length; index++) bytes[index] = file.charCodeAt(index);
    return bytes;
  }
}
