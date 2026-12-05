// Générateur de PDF (pdf.js) : encodage du texte, mesure, structure du fichier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const context = { Math, Object, JSON, String, Array, Number, Uint8Array };
vm.createContext(context);
for (const file of ['pdf-fonts.js', 'pdf.js']) {
  vm.runInContext(readFileSync(new URL(`../../src/js/${file}`, import.meta.url), 'utf8'), context);
}
vm.runInContext('globalThis.api = { toWinAnsi, pdfTextWidth, fitPdfText, wrapPdfText, PdfDocument }', context);
const { toWinAnsi, pdfTextWidth, fitPdfText, wrapPdfText, PdfDocument } = context.api;
/** Octets du PDF lus comme texte (un caractère par octet). */
const latin1 = (bytes) => Buffer.from(bytes).toString('latin1');

test('texte en WinAnsi : accents gardés, caractères absents remplacés', () => {
  assert.equal(toWinAnsi('Épave · Bouée'), 'Épave · Bouée', 'Latin-1 inchangé');
  assert.equal(toWinAnsi('O₂ → ★'), 'O2 -> *');
  assert.equal(toWinAnsi('n° – œuvre …'), 'n° \x96 \x9cuvre \x85', 'tiret, œ et points de suspension à leur code WinAnsi');
  assert.equal(toWinAnsi('É'), 'É', 'accent détaché recomposé');
  assert.equal(toWinAnsi('漢\n'), '? ', 'inconnu : « ? » ; retour à la ligne : espace');
});

test('mesure du texte : largeurs Helvetica, raccourci avec « … », coupure en lignes', () => {
  // « Immersion » en Helvetica-Bold : 5 057 millièmes ; à 8 pt, 40,456 pt = 14,27 mm.
  assert.ok(Math.abs(pdfTextWidth('Immersion', 8, 'bold') - 14.272) < 0.01);
  assert.ok(pdfTextWidth('Immersion', 8, 'bold') > pdfTextWidth('Immersion', 8), 'gras plus large');
  assert.equal(pdfTextWidth('abc', 10, 'italic'), pdfTextWidth('abc', 10), 'italique : largeurs du romain');
  const fitted = fitPdfText('Bouée orange, retour par le mouillage', 20, 8);
  assert.ok(fitted.endsWith('…') && pdfTextWidth(fitted, 8) <= 20, fitted);
  assert.equal(fitPdfText('Court', 20, 8), 'Court');
  const lines = wrapPdfText('Bouée orange, retour par le mouillage', 20, 8);
  assert.ok(lines.length > 1 && lines.every((line) => pdfTextWidth(line, 8) <= 20), JSON.stringify(lines));
  assert.equal(lines.join(' '), 'Bouée orange, retour par le mouillage');
  assert.ok(wrapPdfText('x'.repeat(80), 10, 8).every((line) => pdfTextWidth(line, 8) <= 10), 'mot trop long coupé');
});

test('fichier PDF : pages A4, polices standard, table des objets juste', () => {
  const pdf = new PdfDocument({ title: 'Fiche de sécurité (test)' });
  const landscape = pdf.addPage(297, 210);
  landscape.text('DURAND (Sophie) \\ test', 10, 10, { size: 8.5, style: 'bold' });
  landscape.line(8, 8, 289, 8, { width: 0.5 });
  landscape.fillRect(8, 20, 50, 5.6, 0.9);
  pdf.addPage(210, 297).text('Épave', 10, 10, { size: 8 });
  const file = latin1(pdf.toBytes());

  assert.match(file, /^%PDF-1\.4\n/);
  assert.match(file, /%%EOF\n$/);
  assert.equal((file.match(/\/Type \/Page /g) || []).length, 2);
  assert.match(file, /\/MediaBox \[0 0 841\.89 595\.28\]/, 'A4 paysage');
  assert.match(file, /\/MediaBox \[0 0 595\.28 841\.89\]/, 'A4 portrait');
  for (const font of ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique']) assert.match(file, new RegExp(`/BaseFont /${font} /Encoding /WinAnsiEncoding`));
  assert.ok(file.includes('(DURAND \\(Sophie\\) \\\\ test) Tj'), 'parenthèses et barre oblique inverse échappées');
  assert.ok(file.includes('(\xc9pave) Tj'), 'É en un octet WinAnsi');

  // Chaque entrée de la table « xref » donne la position exacte de son objet ; startxref celle de la table.
  const xrefStart = Number(file.match(/startxref\n(\d+)\n/)[1]);
  assert.ok(file.startsWith('xref\n', xrefStart));
  const [, count] = file.slice(xrefStart).match(/^xref\n0 (\d+)\n/);
  const entries = file.slice(xrefStart).split('\n').slice(3, 2 + Number(count));
  entries.forEach((entry, index) => {
    assert.equal(entry.length, 19, 'entrée de 20 octets avec le saut de ligne');
    assert.ok(file.startsWith(`${index + 1} 0 obj\n`, Number(entry.slice(0, 10))), `objet ${index + 1}`);
  });
  // Longueur déclarée de chaque flux de contenu.
  for (const [, length, content] of file.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g)) assert.equal(content.length, Number(length));
});
