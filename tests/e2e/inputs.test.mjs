// Saisies de la sortie et des palanquées : valeurs impossibles refusées, ordre des onglets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open } from './browser.mjs';

/** Saisit une valeur dans un champ (comme au clavier, puis sortie du champ). */
async function type(page, selector, value) {
  await page.fill(selector, value);
  await page.locator(selector).blur();
}

test('sortie : la date ne peut pas être effacée (contrôle du CACI), pas de nombre négatif', async (t) => {
  const { page, errors } = await open(t);
  await type(page, '[data-outing-field=date]', '');
  assert.equal(await page.inputValue('[data-outing-field=date]'), '2026-12-05', 'date effacée : la précédente est gardée');
  assert.equal(await page.evaluate(() => currentOuting().date), '2026-12-05');

  await type(page, '[data-outing-field=prof]', '-5');
  assert.equal(await page.evaluate(() => currentOuting().prof), 0);
  await type(page, '[data-outing-field=duree]', '-10');
  assert.equal(await page.evaluate(() => currentOuting().duree), 45, 'durée par défaut');
  await type(page, '[data-outing-field=n]', '0');
  assert.equal(await page.evaluate(() => currentOuting().n), 1, 'plongée n° 1 au moins');
  assert.deepEqual(errors, []);
});

test('palanquée : profondeur, durée et O₂ impossibles refusés', async (t) => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  const card = '.group-card >> nth=0 >> ';
  await type(page, card + '[data-group-field=pp]', '-3');
  assert.equal(await page.inputValue(card + '[data-group-field=pp]'), '');
  await type(page, card + '[data-group-field=gaz]', '15');
  assert.equal(await page.inputValue(card + '[data-group-field=gaz]'), '21', 'moins de 21 % : air');
  await type(page, card + '[data-group-field=gaz]', '32');
  assert.equal(await page.inputValue(card + '[data-group-field=gaz]'), '32');
  assert.deepEqual(errors, []);
});

test('onglets des sorties : dans l\'ordre des plongées, même au-delà de la 9e', async (t) => {
  const { page, errors } = await open(t);
  await type(page, '[data-outing-field=n]', '8');
  await page.click('[data-action=next-dive]'); // 9
  await page.click('[data-action=next-dive]'); // 10
  const tabs = await page.locator('.outing-tabs [data-outing-id]').allInnerTexts();
  assert.deepEqual(tabs.map((tab) => tab.split(' · ').at(-1)), ['P8', 'P9', 'P10']);

  // Sortie supprimée : la plus récente restante est affichée.
  await page.click('.outing-tabs [data-outing-id] >> nth=1'); // P9
  await page.click('[data-action=delete-outing]');
  await page.click('.dialog [data-dialog=confirm]');
  assert.equal(await page.evaluate(() => currentOuting().n), 10);
  assert.deepEqual(errors, []);
});

test('nombre trop grand (faute de frappe) : refusé, la valeur précédente est gardée et un message le dit', async (t) => {
  const { page, errors } = await open(t);
  await type(page, '[data-outing-field=prof]', '400');
  assert.match(await page.locator('.dialog').innerText(), /400.*200 au maximum/s);
  await page.click('.dialog [data-dialog=confirm]');
  assert.equal(await page.inputValue('[data-outing-field=prof]'), '40', 'profondeur du site inchangée');

  await page.click('[data-action=generate]');
  const card = '.group-card >> nth=0 >> ';
  const depth = await page.inputValue(card + '[data-group-field=pp]');
  await type(page, card + '[data-group-field=pp]', '255');
  assert.match(await page.locator('.dialog').innerText(), /255.*200 au maximum/s);
  await page.click('.dialog [data-dialog=confirm]');
  assert.equal(await page.inputValue(card + '[data-group-field=pp]'), depth, 'profondeur prévue gardée, ses contrôles aussi');
  assert.deepEqual(errors, []);
});

test('valeurs acceptées à la saisie : identiques après rechargement (mêmes limites qu\'à la relecture)', async (t) => {
  const { page, errors } = await open(t);
  await type(page, '[data-outing-field=n]', '99');
  await type(page, '[data-outing-field=prof]', '200');
  await type(page, '[data-outing-field=duree]', '0.5');
  await page.click('[data-action=generate]');
  await type(page, '.group-card >> nth=0 >> [data-group-field=dr]', '999');
  const saved = await page.evaluate(() => JSON.stringify(currentOuting()));
  assert.equal(JSON.parse(saved).duree, 45, 'moins d\'une minute : durée par défaut');
  await page.reload();
  assert.equal(await page.evaluate(() => JSON.stringify(currentOuting())), saved);
  assert.deepEqual(errors, []);
});
