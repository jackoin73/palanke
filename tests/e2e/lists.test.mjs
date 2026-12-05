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
