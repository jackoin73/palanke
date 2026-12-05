// Fiche de sécurité en PDF dessiné par l'appli : format choisi, tous les plongeurs, rien d'ajouté par le navigateur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { devices } from 'playwright';
import { open } from './browser.mjs';

/** Télécharge le PDF de la fiche (bouton « Imprimer / PDF ») et le renvoie lu comme texte (un caractère par octet). */
async function downloadPdf(page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('.action-bar [data-action=pdf]')]);
  assert.match(download.suggestedFilename(), /^fiche-securite-\d{4}-\d\d-\d\d-epave-du-donator-p1\.pdf$/);
  return readFileSync(await download.path()).toString('latin1');
}

for (const [orientation, mediaBox] of [['paysage', '841.89 595.28'], ['portrait', '595.28 841.89']]) {
  test(`fiche de sécurité en PDF (${orientation}) : A4 ${orientation}, mêmes pages qu'à l'écran, tous les plongeurs, remarque`, async (t) => {
    const { page, errors } = await open(t, { ...devices['iPhone 13'] });
    await page.click('[data-action=generate]');
    await page.evaluate(() => {
      currentOuting().pals[0].rq = 'Bouée orange';
      saveState();
    });
    await page.click('nav [data-screen=fiche]');
    await page.click(`[data-sheet-orientation=${orientation}]`);
    const screenPages = await page.locator('#safety-sheet .sheet-page').count();
    const names = await page.evaluate(() => currentOuting().pals.flatMap((group) => [group.g, ...group.m]).filter(Boolean).map((id) => findDiver(id).nom.toUpperCase()));

    const pdf = await downloadPdf(page);
    assert.match(pdf, /^%PDF-1\.4/);
    assert.equal((pdf.match(/\/Type \/Page /g) || []).length, screenPages, 'autant de pages qu\'à l\'écran');
    assert.equal((pdf.match(new RegExp(`/MediaBox \\[0 0 ${mediaBox.replaceAll('.', '\\.')}\\]`, 'g')) || []).length, screenPages, `toutes les pages en A4 ${orientation}`);
    for (const name of names) assert.ok(pdf.includes(`(${name}) Tj`), `${name} sur la fiche`);
    assert.ok(pdf.includes('(Bouée orange) Tj'.replace('é', '\xe9')), 'remarque du DP');
    assert.ok(!/https?:|file:|localhost/.test(pdf), 'ni adresse ni lien de la page');
    assert.deepEqual(errors, []);
  });
}

test('menu de la fiche : PDF et impression par le navigateur', async (t) => {
  const { page, errors } = await open(t);
  await page.click('nav [data-screen=fiche]');
  await page.click('nav [data-action=open-menu]');
  assert.equal(await page.locator('.action-menu [data-action=pdf]').count(), 1);
  assert.equal(await page.locator('.action-menu [data-action=print]').count(), 1);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('.action-menu [data-action=pdf]')]);
  assert.match(download.suggestedFilename(), /\.pdf$/);
  assert.deepEqual(errors, []);
});

test('fiche de sécurité vierge (menu) : 2 pages à remplir à la main, même sans sortie', async (t) => {
  const { page, errors } = await open(t);
  const names = await page.evaluate(() => state.divers.map((diver) => diver.nom.toUpperCase()));
  await page.evaluate(() => {
    state.sorties = [];
    state.cur = null;
    state.sheetOrientation = 'portrait';
    saveState();
  });
  await page.click('nav [data-screen=fiche]');
  await page.click('nav [data-action=open-menu]');
  assert.equal(await page.locator('.action-menu [data-action=pdf]').count(), 0, 'sans sortie : pas de fiche remplie');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('.action-menu [data-action=blank-pdf]')]);
  assert.equal(download.suggestedFilename(), 'fiche-securite-vierge.pdf');
  const pdf = readFileSync(await download.path()).toString('latin1');
  assert.equal((pdf.match(/\/Type \/Page /g) || []).length, 2, '2 pages');
  assert.equal((pdf.match(/\/MediaBox \[0 0 595\.28 841\.89\]/g) || []).length, 2, 'format choisi (portrait)');
  assert.ok(pdf.includes('(P14) Tj'), '14 palanquées vierges en portrait');
  assert.ok(pdf.includes('Club Subaquatique Exemple'), 'nom du club en tête');
  for (const name of names) assert.ok(!pdf.includes(`(${name}) Tj`), `${name} absent`);
  assert.deepEqual(errors, []);
});
