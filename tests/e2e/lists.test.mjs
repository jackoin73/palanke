// Listes : toutes les sorties accessibles, recherche sans accents, étiquettes des plongeurs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open } from './browser.mjs';

test('sorties : au-delà des 8 onglets récents, toutes restent accessibles (« Toutes »)', async (t) => {
  const { page, errors } = await open(t);
  for (let i = 0; i < 10; i++) await page.click('[data-action=next-dive]'); // 11 sorties : plongées 1 à 11
  assert.equal(await page.locator('.outing-tabs [data-outing-id]').count(), 8, '8 onglets récents');

  await page.click('[data-action=toggle-outing-history]');
  const rows = page.locator('.outing-history [data-outing-id]');
  assert.equal(await rows.count(), 11, 'toutes les sorties listées');
  assert.match(await rows.first().innerText(), /plongée 11/, 'la plus récente en premier');
  assert.match(await rows.last().innerText(), /plongée 1\b/);

  await rows.last().click(); // la plus ancienne, absente des onglets
  assert.equal(await page.evaluate(() => currentOuting().n), 1);
  assert.equal(await page.locator('.outing-history').count(), 0, 'liste refermée');
  assert.deepEqual(errors, []);
});

test('« Toutes » : seulement au-delà de 8 sorties ; se referme d\'un second appui ou quand la sortie affichée change', async (t) => {
  const { page, errors } = await open(t); // 1 sortie
  const button = page.locator('[data-action=toggle-outing-history]');
  const list = page.locator('.outing-history');
  assert.equal(await button.count(), 0, '1 sortie : pas de bouton');
  for (let i = 0; i < 7; i++) await page.click('[data-action=next-dive]');
  assert.equal(await button.count(), 0, '8 sorties : toutes en onglets');
  await page.click('[data-action=next-dive]');
  assert.equal((await button.innerText()).trim(), 'Toutes (9)');

  await button.click();
  assert.equal(await button.getAttribute('aria-expanded'), 'true');
  await button.click();
  assert.equal(await list.count(), 0, 'second appui : refermée');

  await button.click();
  await page.click('[data-action=new-outing]');
  assert.equal(await list.count(), 0, 'nouvelle sortie : liste refermée, ses champs sont visibles');

  await button.click();
  await page.click('[data-screen=plongeurs]');
  await page.click('[data-screen=sortie]');
  assert.equal(await list.count(), 0, 'changement d\'écran : refermée');

  // Ouverte, puis on redescend à 8 sorties et on remonte à 9 : elle ne se rouvre pas toute seule.
  await button.click();
  await page.click('[data-action=delete-outing]');
  await page.click('.dialog [data-dialog=confirm]');
  await page.click('[data-action=next-dive]');
  assert.equal(await list.count(), 0);
  assert.deepEqual(errors, []);
});

test('recherche sans accents ni majuscules, prénom et nom dans n\'importe quel ordre', async (t) => {
  const { page, errors } = await open(t);
  const names = () => page.locator('.participant-row .name').allInnerTexts();
  for (const query of ['andre', 'ANDRÉ', 'andre camille', 'Camille André']) {
    await page.fill('#search', query);
    assert.deepEqual(await names(), ['Camille André'], `« ${query} »`);
  }
  await page.click('[data-screen=plongeurs]');
  await page.fill('#search', 'ines');
  assert.deepEqual(await page.locator('.list-row .name').allInnerTexts(), ['GUERIN Inès']);
  assert.deepEqual(errors, []);
});

test('étiquettes d\'un plongeur : pas de séparateur en trop', async (t) => {
  const { page, errors } = await open(t);
  await page.click('[data-screen=plongeurs]');
  const details = await page.locator('.list-row small:not([style])').allInnerTexts();
  assert.ok(details.length > 0);
  for (const text of details) assert.doesNotMatch(text.trim(), /^·|·$|· ·/, `« ${text} »`);
  const romain = await page.locator('.list-row', { hasText: 'BLANC Romain' }).locator('small').first().innerText();
  assert.equal(romain.trim(), '→ N3');
  assert.deepEqual(errors, []);
});
