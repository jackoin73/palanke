// Fiche d'un plongeur : plein écran sur téléphone, boutons toujours visibles, défilement gardé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { devices } from 'playwright';
import { open } from './browser.mjs';

/** Ouvre la fiche de Camille André (écran Plongeurs). */
async function openCamille(page) {
  await page.click('[data-screen=plongeurs]');
  await page.locator('.list-row[data-action=edit-diver]', { hasText: 'ANDRÉ Camille' }).click();
}

test('smartphone : fiche plein écran, « Annuler / Enregistrer » visibles sans faire défiler', async (t) => {
  const { page, errors } = await open(t, { ...devices['iPhone 13'] });
  await openCamille(page);
  const viewport = page.viewportSize();
  const panel = await page.locator('.modal .panel').boundingBox();
  assert.deepEqual([panel.x, panel.y, panel.width, panel.height], [0, 0, viewport.width, viewport.height], 'tout l\'écran');
  for (const action of ['close-editor', 'save-diver']) {
    const button = await page.locator(`.modal [data-action=${action}]`).boundingBox();
    assert.ok(button.y + button.height <= viewport.height, `${action} visible (${Math.round(button.y)} px)`);
  }

  // Choix en bas de la fiche : elle est redessinée sans remonter en haut.
  await page.locator('.editor-body').evaluate((body) => (body.scrollTop = body.scrollHeight));
  const scrolled = await page.locator('.editor-body').evaluate((body) => body.scrollTop);
  assert.ok(scrolled > 0, 'la fiche défile');
  await page.locator('.modal [data-training=N2]').click();
  assert.equal(await page.locator('.editor-body').evaluate((body) => body.scrollTop), scrolled, 'position gardée');
  assert.deepEqual(errors, []);
});

test('nouveau plongeur : le curseur est dans « Prénom »', async (t) => {
  const { page, errors } = await open(t);
  await page.click('[data-screen=plongeurs]');
  await page.click('[data-action=edit-diver]:not([data-diver-id])');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.diverField), 'prenom');
  assert.deepEqual(errors, []);
});
