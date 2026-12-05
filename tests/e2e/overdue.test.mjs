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
