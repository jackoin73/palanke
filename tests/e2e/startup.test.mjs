// Démarrage : les écouteurs et minuteries de l'appli sont posés une seule fois, quel que soit le nombre
// de changements d'écran (sinon ils s'accumulent et ralentissent l'appli au fil de la journée).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, url } from './browser.mjs';

const SCREENS = ['plongeurs', 'sortie', 'palanquees', 'fiche'];

test('changer d\'écran ne repose ni écouteurs ni minuteries', async (t) => {
  const { ctx, errors } = await open(t);
  await ctx.addInitScript(() => {
    window.__counts = { interval: 0, storage: 0, visibility: 0 };
    const setIntervalOriginal = window.setInterval;
    window.setInterval = (...args) => (window.__counts.interval++, setIntervalOriginal(...args));
    const addOriginal = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type, ...rest) {
      if (type === 'storage') window.__counts.storage++;
      if (type === 'visibilitychange') window.__counts.visibility++;
      return addOriginal.call(this, type, ...rest);
    };
  });
  const page = await ctx.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url);
  const before = await page.evaluate(() => ({ ...window.__counts }));
  assert.deepEqual(before, { interval: 1, storage: 1, visibility: 1 });
  for (let round = 0; round < 3; round++) {
    for (const screen of SCREENS) await page.click(`nav [data-screen=${screen}]`);
  }
  assert.deepEqual(await page.evaluate(() => ({ ...window.__counts })), before, 'rien de plus après 12 changements d\'écran');
  assert.deepEqual(errors, []);
});

test('le message de démarrage n\'est affiché qu\'une fois', async (t) => {
  const { page, errors } = await open(t);
  await page.evaluate(() => localStorage.setItem('palq', '{illisible'));
  await page.reload();
  await page.click('.dialog [data-dialog=confirm]');
  for (const screen of SCREENS) {
    await page.click(`nav [data-screen=${screen}]`);
    assert.equal(await page.locator('.dialog').count(), 0, `pas de message en ouvrant ${screen}`);
  }
  assert.deepEqual(errors, []);
});
