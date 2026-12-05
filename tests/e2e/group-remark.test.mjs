// Remarque du DP sur une palanquée : saisie sur la carte, reportée sur la fiche de sécurité, sans effet sur les contrôles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { devices } from 'playwright';
import { open } from './browser.mjs';

/** Ouvre l'appli sur l'écran Palanquées, palanquées générées. */
async function openGroups(t, options) {
  const opened = await open(t, options);
  await opened.page.click('[data-screen=palanquees]');
  await opened.page.click('[data-action=generate]');
  return opened;
}

test('remarque : « ✎ Remarque » ouvre le champ ; la remarque va dans la case du n° de la fiche, sans changer les contrôles', async (t) => {
  const { page, errors } = await openGroups(t);
  const card = () => page.locator('.group-card').first();
  const findingsBefore = await page.evaluate(() => JSON.stringify(currentOuting().pals.map((group) => checkGroup(group, currentOuting()))));

  assert.equal(await card().locator('[data-group-field=rq]').count(), 0, 'pas de champ tant qu\'il n\'y a pas de remarque');
  await card().locator('[data-action=open-group-remark]').click();
  const field = card().locator('[data-group-field=rq]');
  assert.ok(await field.evaluate((input) => input === document.activeElement), 'curseur dans le champ');
  await field.fill('Bouée orange, retour par le mouillage');
  await field.blur();
  assert.equal(await page.evaluate(() => currentOuting().pals[0].rq), 'Bouée orange, retour par le mouillage');
  const findingsAfter = await page.evaluate(() => JSON.stringify(currentOuting().pals.map((group) => checkGroup(group, currentOuting()))));
  assert.equal(findingsAfter, findingsBefore, 'aucun effet sur les contrôles');
  assert.equal(await page.locator('.group-card').nth(1).locator('[data-action=open-group-remark]').count(), 1, 'les autres palanquées n\'ont qu\'un bouton');

  await page.click('[data-screen=fiche]');
  for (const orientation of ['paysage', 'portrait']) {
    await page.click(`[data-sheet-orientation=${orientation}]`);
    const numberCell = page.locator('#safety-sheet tr.group-start').first().locator('.group-cell');
    assert.match(await numberCell.innerText(), /P1[\s\S]*Bouée orange, retour par le mouillage/, `${orientation} : remarque sous le numéro`);
    const overflow = await page.evaluate(() => [...document.querySelectorAll('.sheet-page')].filter((sheetPage) => sheetPage.querySelector('.sheet-content').scrollHeight > sheetPage.clientHeight).length);
    assert.equal(overflow, 0, `${orientation} : aucune page ne déborde`);
  }
  assert.deepEqual(errors, []);
});

test('remarque très longue : coupée dans sa case, la fiche ne déborde pas ; effacée pour la plongée suivante', async (t) => {
  const { page, errors } = await openGroups(t, { ...devices['iPhone 13'] });
  await page.evaluate(() => {
    currentOuting().pals.forEach((group) => { group.rq = 'Remarque très longue '.repeat(10).slice(0, MAX_REMARK_LENGTH); });
    saveState();
    render();
  });
  assert.ok(await page.locator('.group-card').first().locator('[data-group-field=rq]').isVisible(), 'remarque affichée sur téléphone');
  await page.click('[data-screen=fiche]');
  for (const orientation of ['paysage', 'portrait']) {
    await page.click(`[data-sheet-orientation=${orientation}]`);
    const overflow = await page.evaluate(() => [...document.querySelectorAll('.sheet-page')].filter((sheetPage) => sheetPage.querySelector('.sheet-content').scrollHeight > sheetPage.clientHeight).length);
    assert.equal(overflow, 0, `${orientation} : aucune page ne déborde`);
    const widths = await page.locator('#safety-sheet .sheet-page').first().locator('col').evaluateAll((cols) => cols.reduce((sum, col) => sum + parseFloat(col.style.width), 0));
    assert.equal(widths, orientation === 'paysage' ? 281 : 194, `${orientation} : largeur totale inchangée`);
  }

  await page.click('[data-screen=sortie]');
  await page.click('[data-action=next-dive]');
  assert.ok(await page.evaluate(() => currentOuting().pals.every((group) => !('rq' in group))), 'plongée suivante : remarques effacées');
  assert.deepEqual(errors, []);
});
