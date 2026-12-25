// Alerte de retard : une palanquée immergée dont l'heure de sortie prévue est dépassée est signalée
// sans que le DP ait besoin de toucher l'écran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, url } from './browser.mjs';

test('alerte de retard affichée d\'elle-même quand l\'heure de sortie prévue est dépassée', async (t) => {
  const { ctx, errors } = await open(t); // données d'exemple : sortie du 05/12/2026
  const page = await ctx.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install({ time: new Date('2026-12-05T10:00:00') });
  await page.goto(url);
  await page.click('[data-action=generate]');
  // P1 immergée à 10:00 pour 45 min.
  await page.evaluate(() => {
    Object.assign(currentOuting().pals[0], { hi: '10:00', dp: 45 });
    saveState();
    render();
  });
  const alert = page.locator('.group-card').first().locator('.finding', { hasText: 'Sortie prévue dépassée' });
  assert.equal(await alert.count(), 0, 'pas encore en retard');

  await page.clock.runFor(52 * 60_000); // 10:52 : 7 min de retard, sans aucune action du DP
  assert.equal(await alert.count(), 1, 'retard signalé');
  assert.match(await page.locator('.action-bar').innerText(), /bloquant/);

  // Pendant une saisie, l'écran n'est pas redessiné (le champ garderait sinon le clavier fermé).
  await page.click('.group-card >> nth=0 >> [data-group-field=pl]');
  await page.keyboard.type('3 min');
  await page.clock.runFor(2 * 60_000);
  assert.equal(await page.inputValue('.group-card >> nth=0 >> [data-group-field=pl]'), '3 min');
  assert.deepEqual(errors, []);
});

test('mise à jour des alertes : le focus clavier reste sur le bouton où il était', async (t) => {
  const { ctx, errors } = await open(t);
  const page = await ctx.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install({ time: new Date('2026-12-05T10:00:00') });
  await page.goto(url);
  await page.click('[data-action=generate]');
  await page.evaluate(() => {
    Object.assign(currentOuting().pals[0], { hi: '10:00', dp: 45 });
    saveState();
    render();
  });
  const groupId = await page.evaluate(() => currentOuting().pals[1].id);
  await page.focus(`[data-group-id="${groupId}"] [data-action=delete-group]`);
  await page.clock.runFor(52 * 60_000); // plusieurs redessins de l'écran
  assert.equal(await page.locator('.finding', { hasText: 'Sortie prévue dépassée' }).count(), 1, 'écran bien redessiné');
  const focused = await page.evaluate(() => [document.activeElement.dataset.action, document.activeElement.closest('[data-group-id]')?.dataset.groupId]);
  assert.deepEqual(focused, ['delete-group', groupId]);
  assert.deepEqual(errors, []);
});

test('retard d\'une palanquée en dérogation : signalé, mais pas inscrit comme dérogation sur la fiche', async (t) => {
  const { ctx, errors } = await open(t);
  const page = await ctx.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install({ time: new Date('2026-12-05T11:00:00') });
  await page.goto(url);
  await page.click('[data-action=generate]');
  await page.evaluate(() => {
    const [late, derogated] = currentOuting().pals;
    Object.assign(late, { hi: '10:00', dp: 45 });
    Object.assign(derogated, { hi: '10:00', dp: 45, pp: 61 }); // 61 m : non conforme
    saveState();
    render();
  });
  const cards = page.locator('.group-card');
  assert.equal(await cards.nth(0).locator('.stamp').innerText(), 'EN RETARD');
  assert.equal(await cards.nth(0).locator('[data-group-field=der]').count(), 0, 'rien à déroger');
  await cards.nth(1).locator('[data-group-field=der]').check();
  assert.equal(await cards.nth(1).locator('.stamp').innerText(), 'EN RETARD');
  assert.match(await page.locator('.action-bar').innerText(), /2 point\(s\) bloquant/, 'la dérogation ne cache pas le retard');

  await page.click('[data-screen=fiche]');
  const derogations = await page.locator('.derogations').innerText();
  assert.match(derogations, /60 m maximum/);
  assert.doesNotMatch(derogations, /dépassée/);
  assert.deepEqual(errors, []);
});
