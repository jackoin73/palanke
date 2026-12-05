// Sites de plongée favoris : ajout depuis l'écran Sortie, choix en un geste, liste dans les Paramètres.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { devices } from 'playwright';
import { open } from './browser.mjs';

test('sites favoris : ajouter le site de la sortie, le choisir pour une nouvelle sortie, le retirer', async (t) => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  await page.click('nav [data-screen=sortie]');
  const site = await page.evaluate(() => [currentOuting().site, currentOuting().prof, currentOuting().bateau]);
  assert.equal(await page.locator('[data-favorite-site]').count(), 0, 'aucun favori au départ');

  await page.click('[data-action=toggle-favorite-site]');
  assert.deepEqual(await page.evaluate(() => state.sites.map(({ nom, prof, bateau }) => [nom, prof, bateau])), [site]);
  assert.match(await page.locator('[data-action=toggle-favorite-site]').innerText(), /Retirer des favoris/);
  assert.equal(await page.locator('[data-favorite-site].active').count(), 1, 'site de la sortie en évidence');

  // Nouvelle sortie : le site favori remplit site, profondeur et bateau en un geste.
  await page.click('[data-action=new-outing]');
  await page.fill('[data-outing-field=prof]', '20');
  await page.locator('[data-outing-field=prof]').blur();
  await page.click('[data-favorite-site]');
  assert.deepEqual(await page.evaluate(() => [currentOuting().site, currentOuting().prof, currentOuting().bateau]), site);
  assert.equal(await page.inputValue('[data-outing-field=site]'), site[0]);

  // Paramètres : liste des favoris, « Retirer ».
  await page.click('nav [data-action=open-menu]');
  await page.click('.action-menu [data-action=open-settings]');
  assert.match(await page.locator('.settings', { hasText: 'Sites favoris' }).innerText(), new RegExp(site[0]));
  await page.click('[data-action=delete-favorite-site]');
  assert.deepEqual(await page.evaluate(() => state.sites), []);
  assert.deepEqual(errors, []);
});

test('sites favoris : la profondeur choisie est reportée sur les palanquées ; formulaire gardé ouvert sur téléphone', async (t) => {
  const { page, errors } = await open(t, { ...devices['iPhone 13'] });
  await page.click('[data-action=generate]');
  await page.evaluate(() => {
    state.sites = [{ id: 'gab', nom: 'La Gabinière', prof: 25, bateau: '' }];
    saveState();
  });
  await page.click('nav [data-screen=sortie]');
  const boat = await page.evaluate(() => currentOuting().bateau);
  await page.click('[data-action=toggle-outing-form]'); // champs repliés derrière le résumé : « Modifier »
  await page.click('[data-favorite-site=gab]');
  assert.ok(await page.locator('[data-outing-field=site]').isVisible(), 'champs toujours ouverts');
  assert.deepEqual(await page.evaluate(() => [currentOuting().site, currentOuting().prof, currentOuting().bateau]), ['La Gabinière', 25, boat], 'bateau du favori vide : celui de la sortie gardé');
  assert.ok(await page.evaluate(() => currentOuting().pals.every((group) => +group.pp <= 25)), 'profondeur reportée sur les palanquées');
  assert.deepEqual(errors, []);
});
