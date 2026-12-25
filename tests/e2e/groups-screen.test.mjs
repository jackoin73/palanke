// Écran Palanquées : fiches compactes sur téléphone, boutons « Mise à l'eau » / « Sortie de l'eau ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { devices } from 'playwright';
import { open, url } from './browser.mjs';

/** Ouvre l'appli sur l'écran Palanquées, palanquées générées. */
async function openGroups(t, options) {
  const opened = await open(t, options);
  await opened.page.click('[data-screen=palanquees]');
  await opened.page.click('[data-action=generate]');
  return opened;
}

test('smartphone : paramètres prévus résumés, « Modifier » les affiche', async (t) => {
  const { page, errors } = await openGroups(t, { ...devices['iPhone 13'] });
  const card = page.locator('.group-card').first();
  const depth = card.locator('[data-group-field=pp]');
  assert.ok(!(await depth.isVisible()), 'champs repliés');
  assert.match(await card.locator('.group-plan-summary').innerText(), /Prévu : \d+ m · \d+ min/);
  assert.doesNotMatch(await card.locator('.group-plan-summary').innerText(), /air|nitrox/, 'nitrox retiré de l\'appli : pas de mélange');

  await card.locator('[data-action=toggle-group-plan]').click();
  await page.locator('.group-card').first().locator('[data-group-field=pp]').fill('18');
  await page.locator('.group-card').first().locator('[data-group-field=pp]').blur();
  assert.ok(await page.locator('.group-card').first().locator('[data-group-field=pp]').isVisible(), 'reste ouvert pendant la saisie');
  await page.locator('.group-card').first().locator('[data-action=toggle-group-plan]').click();
  assert.ok(!(await page.locator('.group-card').first().locator('[data-group-field=pp]').isVisible()));
  assert.match(await page.locator('.group-card').first().locator('.group-plan-summary').innerText(), /Prévu : 18 m/);

  // Palanquée ajoutée sans durée : champs ouverts pour la renseigner, et pas refermés en la saisissant.
  await page.evaluate(() => {
    currentOuting().pals.push(newGroup('PE', null, [], '', ''));
    saveState();
    render();
  });
  const last = () => page.locator('.group-card').last();
  assert.ok(await last().locator('[data-group-field=pp]').isVisible(), 'à renseigner : champs ouverts');
  await last().locator('[data-group-field=pp]').fill('20');
  await last().locator('[data-group-field=pp]').blur();
  await last().locator('[data-group-field=dp]').fill('40');
  await last().locator('[data-group-field=dp]').blur();
  assert.ok(await last().locator('[data-group-field=dp]').isVisible(), 'tout renseigné : toujours ouverts');
  assert.deepEqual(errors, []);
});

test('« ⏱ Mise à l\'eau » puis « ⏱ Sortie de l\'eau » ; réalisé affiché une fois à l\'eau (téléphone)', async (t) => {
  const { ctx, errors } = await open(t, { ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install({ time: new Date('2026-12-05T10:12:00') });
  await page.goto(url);
  await page.click('[data-screen=palanquees]');
  await page.click('[data-action=generate]');
  const card = () => page.locator('.group-card').first();

  assert.equal(await card().locator('[data-group-field=hi]').count(), 0, 'pas encore de champ heure');
  assert.ok(!(await card().locator('[data-group-field=pr]').isVisible()), 'réalisé masqué avant la plongée');
  await card().locator('[data-time-field=hi]').click();
  assert.equal(await card().locator('[data-group-field=hi]').inputValue(), '10:12');
  assert.ok(await card().locator('[data-group-field=pr]').isVisible(), 'à l\'eau : réalisé affiché');

  await page.clock.runFor(40 * 60_000);
  await card().locator('[data-time-field=hs]').click();
  assert.equal(await card().locator('[data-group-field=hs]').inputValue(), '10:52');
  assert.equal(await card().locator('.time-button').count(), 0);

  // Heure d'immersion mise par erreur : l'effacer fait revenir le bouton.
  await page.evaluate(() => {
    Object.assign(currentOuting().pals[0], { hs: '', pr: '', dr: '', pl: '' });
    saveState();
    render();
  });
  await card().locator('[data-group-field=hi]').fill(''); // champ heure : enregistré tout de suite
  assert.equal(await card().locator('[data-time-field=hi]').count(), 1);
  assert.deepEqual(errors, []);
});

test('« À placer » : tout le monde placé, c\'est dit', async (t) => {
  const { page, errors } = await openGroups(t);
  const pool = page.locator('[data-action=drop-in-pool]');
  assert.match(await pool.innerText(), /Touchez un plongeur puis sa palanquée/);
  await page.evaluate(() => {
    delete currentOuting().parts[unplacedParticipants(currentOuting())[0]];
    saveState();
    render();
  });
  assert.match(await pool.innerText(), /Tout le monde est placé/);
  assert.deepEqual(errors, []);
});

test('ordinateur : paramètres prévus et réalisés toujours affichés, pas de résumé', async (t) => {
  const { page, errors } = await openGroups(t);
  const card = page.locator('.group-card').first();
  for (const field of ['pp', 'dp', 'pr', 'dr', 'pl']) assert.ok(await card.locator(`[data-group-field=${field}]`).isVisible(), field);
  assert.ok(!(await card.locator('.group-plan-summary').isVisible()));
  assert.deepEqual(errors, []);
});

test('Regénérer : prévient si des palanquées sont déjà à l\'eau', async (t) => {
  const { page, errors } = await openGroups(t);
  const question = page.locator('.dialog p');
  await page.click('.action-bar [data-action=generate]');
  assert.doesNotMatch(await question.innerText(), /à l'eau/, 'aucune palanquée partie');
  await page.click('.dialog [data-dialog=cancel]');

  await page.locator('.group-card').first().locator('[data-action=set-time]').click();
  await page.click('.action-bar [data-action=generate]');
  assert.match(await question.innerText(), /1 palanquée\(s\) déjà à l'eau/);
  await page.click('.dialog [data-dialog=cancel]');
  assert.ok(await page.evaluate(() => currentOuting().pals[0].hi), 'annulé : heure gardée');
  assert.deepEqual(errors, []);
});

test('dérogation : ne couvre que les erreurs acceptées, à la profondeur du moment', async (t) => {
  const { page, errors } = await openGroups(t);
  const card = page.locator('.group-card').first();
  const stamp = async () => card.locator('.stamp').innerText();
  const setDepth = async (depth) => {
    await card.locator('[data-group-field=pp]').fill(depth);
    await card.locator('[data-group-field=pp]').blur();
  };
  await setDepth('61');
  assert.equal(await stamp(), 'NON CONFORME');
  await card.locator('[data-group-field=der]').check();
  assert.equal(await stamp(), 'DÉROGATION');
  await page.reload();
  await page.click('[data-screen=palanquees]');
  assert.equal(await stamp(), 'DÉROGATION', 'gardée au rechargement');

  await setDepth('70'); // même message, plus profond
  assert.equal(await stamp(), 'NON CONFORME');
  assert.match(await card.innerText(), /confirmer la dérogation/);
  await card.locator('[data-group-field=der]').check();
  assert.equal(await stamp(), 'DÉROGATION', 'confirmée');

  await page.evaluate(() => { // nouvelle erreur, à la même profondeur
    findDiver(currentOuting().pals[0].m[0]).caci = '2020-01-01';
    saveState();
    render();
  });
  assert.equal(await stamp(), 'NON CONFORME');
  assert.equal(await page.evaluate(() => sheetDerogations(currentOuting()).length), 0, 'pas inscrite tant qu\'elle n\'est pas confirmée');

  // Ancienne sauvegarde, sans la liste des erreurs acceptées : la dérogation reste valable.
  await page.evaluate(() => {
    delete currentOuting().pals[0].derOk;
    render();
  });
  assert.equal(await stamp(), 'DÉROGATION');
  assert.deepEqual(errors, []);
});

test('profondeur prévue manquante : « À COMPLÉTER », pas « CONFORME »', async (t) => {
  const { page, errors } = await openGroups(t);
  const card = page.locator('.group-card').first();
  const bar = page.locator('.action-bar');
  assert.equal(await card.locator('.stamp').innerText(), 'CONFORME');
  assert.match(await bar.innerText(), /Conforme/);

  await card.locator('[data-group-field=pp]').fill('');
  await card.locator('[data-group-field=pp]').blur();
  assert.equal(await card.locator('.stamp').innerText(), 'À COMPLÉTER');
  assert.match(await bar.innerText(), /À compléter/);
  assert.doesNotMatch(await bar.innerText(), /Conforme/);

  await card.locator('[data-group-field=pp]').fill('20');
  await card.locator('[data-group-field=pp]').blur();
  assert.equal(await card.locator('.stamp').innerText(), 'CONFORME');
  assert.deepEqual(errors, []);
});
