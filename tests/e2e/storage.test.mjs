// Stockage dans le navigateur : données illisibles, enregistrement impossible, deux onglets ouverts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, url } from './browser.mjs';

test('données enregistrées illisibles : l\'appli démarre, prévient et garde une copie', async (t) => {
  const { page, errors } = await open(t);
  await page.evaluate(() => localStorage.setItem('palq', '{"divers":[{"nom":"tronqu'));
  await page.reload();
  assert.match(await page.locator('.dialog').innerText(), /illisibles.*Restaurez/s);
  await page.click('.dialog [data-dialog=confirm]');
  assert.equal(await page.evaluate(() => localStorage.getItem('palq-illisible')), '{"divers":[{"nom":"tronqu', 'copie gardée');
  assert.equal(await page.locator('nav [data-screen=plongeurs].active').count(), 1, 'appli utilisable');
  assert.deepEqual(errors, []);
});

test('enregistrement impossible (mémoire pleine) : le DP est prévenu une fois', async (t) => {
  const { page, errors } = await open(t);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('mémoire pleine', 'QuotaExceededError');
    };
  });
  await page.click('[data-action=new-outing]');
  assert.match(await page.locator('.dialog').innerText(), /n'ont pas pu être enregistrées/);
  await page.click('.dialog [data-dialog=confirm]');
  await page.click('[data-action=new-outing]');
  assert.equal(await page.locator('.dialog').count(), 0, 'pas de message à chaque modification');
  assert.equal(await page.evaluate(() => state.sorties.length), 3, 'les modifications restent à l\'écran');
  assert.deepEqual(errors, []);
});

test('stockage indisponible au démarrage (navigation privée) : l\'appli démarre et prévient', async (t) => {
  const { ctx, errors } = await open(t);
  await ctx.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new DOMException('refusé', 'SecurityError');
    };
  });
  const page = await ctx.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url);
  assert.match(await page.locator('.dialog').innerText(), /ne permet pas d'enregistrer/);
  assert.deepEqual(errors, []);
});

test('deux onglets ouverts : les modifications de l\'un apparaissent dans l\'autre', async (t) => {
  const { page, ctx, errors } = await open(t);
  const other = await ctx.newPage();
  other.on('pageerror', (error) => errors.push(error.message));
  await other.goto(url);
  await other.click('[data-screen=sortie]');
  assert.equal(await other.locator('.outing-tabs [data-outing-id]').count(), 1);

  await page.click('[data-action=new-outing]');
  await other.waitForFunction(() => document.querySelectorAll('.outing-tabs [data-outing-id]').length === 2);

  // L'autre onglet modifie à son tour : rien de ce qui a été fait dans le premier n'est perdu.
  await other.fill('[data-outing-field=site]', 'Tombant');
  await other.locator('[data-outing-field=site]').blur();
  await page.waitForFunction(() => currentOuting().site === 'Tombant');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('palq')).sorties.length), 2);
  assert.deepEqual(errors, []);
});
