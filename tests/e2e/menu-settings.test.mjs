// Menu d'actions (tous les écrans) et écran Paramètres.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { devices } from 'playwright';
import { open, url } from './browser.mjs';

/** Ouvre le menu et touche l'entrée `action`. */
async function chooseInMenu(page, action) {
  await page.click('nav [data-action=open-menu]');
  await page.click(`.action-menu [data-action=${action}]`);
}

/** Ouvre l'écran Paramètres par le menu. */
const openSettings = (page) => chooseInMenu(page, 'open-settings');

test('menu : sur chaque écran, actions de l\'écran puis actions générales ; Fermer, Échap et toucher à côté le ferment', async (t) => {
  const { page, errors } = await open(t, { ...devices['iPhone 13'] });
  const menu = page.locator('.action-menu');
  const expected = { plongeurs: 'delete-all-divers', sortie: 'delete-all-outings', palanquees: 'delete-all-groups', fiche: 'print' };
  for (const [screen, action] of Object.entries(expected)) {
    await page.click(`nav [data-screen=${screen}]`);
    if (screen === 'palanquees') await page.click('.action-bar [data-action=generate]');
    await page.click('nav [data-action=open-menu]');
    assert.equal(await menu.locator(`[data-action=${action}]`).count(), 1, `${screen} : action propre à l'écran`);
    for (const general of ['open-settings', 'export', 'open-import', 'erase-all-data']) {
      // (« Importer une sortie » de l'écran Sortie utilise aussi open-import : au moins une fois.)
      assert.ok((await menu.locator(`[data-action=${general}]`).count()) >= 1, `${screen} : ${general}`);
    }
    const box = await menu.boundingBox();
    assert.ok(box.y + box.height >= page.viewportSize().height - 1, 'téléphone : feuille posée en bas de l\'écran');
    await page.click('.action-menu [data-menu-close]');
    assert.equal(await menu.count(), 0, 'Fermer');
  }
  await page.click('nav [data-action=open-menu]');
  await page.keyboard.press('Escape');
  assert.equal(await menu.count(), 0, 'Échap');
  await page.click('nav [data-action=open-menu]');
  await page.mouse.click(200, 20);
  assert.equal(await menu.count(), 0, 'toucher à côté');
  assert.deepEqual(errors, []);
});

test('menu : tout supprimer (palanquées, sorties, plongeurs), après confirmation', async (t) => {
  const { page, errors } = await open(t);
  const confirm = () => page.click('.dialog [data-dialog=confirm]');
  await page.click('[data-action=generate]');
  const placed = await page.evaluate(() => currentOuting().pals.flatMap((group) => [group.g, ...group.m]).filter(Boolean).length);

  await chooseInMenu(page, 'unplace-all');
  await confirm();
  assert.ok(await page.locator('.group-card').count() > 0, 'les palanquées restent');
  assert.equal(await page.locator('[data-action=drop-in-pool] .chip').count(), placed + 1, 'tout le monde à placer');

  await chooseInMenu(page, 'delete-all-groups');
  await page.click('.dialog [data-dialog=cancel]');
  assert.ok(await page.locator('.group-card').count() > 0, 'annulé : rien de supprimé');
  await chooseInMenu(page, 'delete-all-groups');
  await confirm();
  assert.equal(await page.locator('.group-card').count(), 0);

  await page.click('nav [data-screen=sortie]');
  await page.click('[data-action=next-dive]');
  await chooseInMenu(page, 'delete-all-outings');
  await confirm();
  assert.equal(await page.evaluate(() => state.sorties.length), 0);
  assert.equal(await page.evaluate(() => state.divers.length), 29, 'plongeurs gardés');

  await page.click('nav [data-screen=plongeurs]');
  await chooseInMenu(page, 'delete-all-divers');
  await confirm();
  assert.equal(await page.evaluate(() => state.divers.length), 0);
  assert.equal(await page.locator('.action-bar [data-action=load-demo]').count(), 1, 'fichier vide : données d\'exemple proposées');
  assert.deepEqual(errors, []);
});

test('menu : « Effacer toutes les données » garde les paramètres ; « Sauvegarder » télécharge un fichier', async (t) => {
  const { page, errors } = await open(t);
  await openSettings(page);
  await page.click('[data-setting-name=ppo2][data-setting-choice="1.4"]');
  const [download] = await Promise.all([page.waitForEvent('download'), chooseInMenu(page, 'export')]);
  assert.match(download.suggestedFilename(), /^palanke-\d{4}-\d\d-\d\d\.json$/);

  await chooseInMenu(page, 'erase-all-data');
  assert.match(await page.locator('.dialog').innerText(), /Sauvegarder/, 'conseille de sauvegarder avant');
  await page.click('.dialog [data-dialog=confirm]');
  assert.deepEqual(await page.evaluate(() => [state.divers.length, state.sorties.length, state.reglages.ppo2, state.club]), [0, 0, 1.4, 'Club Subaquatique Exemple']);
  await page.click('nav [data-action=open-menu]');
  assert.ok(await page.locator('.action-menu [data-action=erase-all-data]').isDisabled(), 'plus rien à effacer');
  assert.deepEqual(errors, []);
});

test('paramètres : PpO₂ maximale appliquée aux contrôles, enregistrée', async (t) => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  // P1 au nitrox 32 % à 34 m : conforme à 1,6 bar (40 m max), pas à 1,4 bar (33 m max).
  await page.evaluate(() => {
    const group = currentOuting().pals.find((other) => findDiver(other.g)?.nx === 'PNC' && other.m.every((id) => findDiver(id).nx === 'PNC'))
      ?? currentOuting().pals[0];
    Object.assign(group, { gaz: 32, pp: 34 });
    window.testGroupId = group.id;
    saveState();
  });
  const ppo2Findings = () => page.evaluate(() => checkGroup(findGroup(currentOuting(), window.testGroupId), currentOuting()).map((finding) => finding.message).filter((message) => /PpO₂/.test(message)));
  assert.deepEqual(await ppo2Findings(), []);

  await openSettings(page);
  assert.equal(await page.locator('nav [data-action=open-menu].active').count(), 1, 'Menu en évidence dans la navigation');
  assert.ok(await page.locator('.action-bar').isHidden(), 'pas de barre d\'actions vide');
  assert.match(await page.locator('main').innerText(), /32 % : 40 m/);
  await page.click('[data-setting-name=ppo2][data-setting-choice="1.4"]');
  assert.match(await page.locator('main').innerText(), /32 % : 33 m/, 'exemples mis à jour');
  assert.deepEqual(await ppo2Findings(), ['Nitrox 32 % : 33 m max (PpO₂ 1,4 bar)']);

  await page.reload();
  assert.equal(await page.evaluate(() => state.reglages.ppo2), 1.4, 'paramètre enregistré');
  assert.deepEqual(errors, []);
});

test('paramètres : délai de l\'alerte de retard', async (t) => {
  const { ctx, errors } = await open(t);
  const page = await ctx.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install({ time: new Date('2026-12-05T10:00:00') });
  await page.goto(url);
  await openSettings(page);
  await page.click('[data-setting-name=retard][data-setting-choice="15"]');
  await page.click('nav [data-screen=palanquees]');
  await page.click('.action-bar [data-action=generate]');
  await page.evaluate(() => {
    Object.assign(currentOuting().pals[0], { hi: '10:00', dp: 45 });
    saveState();
    render();
  });
  const alert = page.locator('.group-card').first().locator('.finding', { hasText: 'Sortie prévue dépassée' });
  await page.clock.runFor(52 * 60_000); // 7 min de retard : pas encore d'alerte (15 min choisies)
  assert.equal(await alert.count(), 0);
  await page.clock.runFor(10 * 60_000); // 17 min de retard
  assert.equal(await alert.count(), 1);
  assert.deepEqual(errors, []);
});

test('paramètres : affichage de l\'âge, du nitrox et des formations ; valeurs d\'une nouvelle sortie ; club', async (t) => {
  const { page, errors } = await open(t);
  const tags = async (name) => page.locator('.list-row', { hasText: name }).first().innerText();
  await page.click('nav [data-screen=plongeurs]');
  const nitroxDiver = await page.evaluate(() => displayName(state.divers.find((diver) => diver.nx)).split(' ')[1].toUpperCase());
  const traineeDiver = await page.evaluate(() => displayName(state.divers.find((diver) => diver.form)).split(' ')[1].toUpperCase());
  const adult = await page.evaluate(() => { const diver = state.divers.find((other) => ageAt(other) >= 18); return [diver.nom.toUpperCase(), ageAt(diver)]; });
  assert.match(await tags(nitroxDiver), /Nitrox/);
  assert.match(await tags(traineeDiver), /→/);
  assert.doesNotMatch(await tags(adult[0]), / ans/, 'par défaut, âge des mineurs seulement');

  await openSettings(page);
  await page.click('[data-setting-name=age][data-setting-choice=tous]');
  await page.click('[data-setting-name=nitrox][data-setting-choice=false]');
  await page.click('[data-setting-name=formation][data-setting-choice=false]');
  for (const [field, value] of [['[data-setting-field=prof]', '25'], ['[data-setting-field=duree]', '50'], ['[data-setting=club]', 'Club de test']]) {
    await page.fill(field, value);
    await page.locator(field).blur(); // enregistré en quittant le champ
  }

  await page.click('nav [data-screen=plongeurs]');
  assert.match(await tags(adult[0]), new RegExp(`${adult[1]} ans`), 'âge de tous');
  assert.doesNotMatch(await tags(nitroxDiver), /Nitrox/, 'nitrox masqué');
  assert.doesNotMatch(await tags(traineeDiver), /→/, 'formation masquée');

  await page.click('nav [data-screen=sortie]');
  assert.equal(await page.locator('main [data-setting=club]').count(), 0, 'le club est dans les paramètres');
  await page.click('[data-action=new-outing]');
  assert.deepEqual(await page.evaluate(() => [currentOuting().prof, currentOuting().duree]), [25, 50], 'nouvelle sortie : valeurs des paramètres');
  await page.click('nav [data-screen=fiche]');
  assert.match(await page.locator('.sheet-title').innerText(), /Club de test/);

  await openSettings(page);
  await page.fill('[data-setting-field=prof]', '999');
  await page.locator('[data-setting-field=prof]').blur();
  assert.match(await page.locator('.dialog').innerText(), /200 au maximum/, 'valeur trop grande refusée');
  await page.click('.dialog [data-dialog=confirm]');
  assert.equal(await page.inputValue('[data-setting-field=prof]'), '25');
  assert.deepEqual(errors, []);
});

test('paramètres : alerte de retard désactivée, puis réactivée', async (t) => {
  const { ctx, errors } = await open(t);
  const page = await ctx.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install({ time: new Date('2026-12-05T10:00:00') });
  await page.goto(url);
  await openSettings(page);
  await page.click('[data-setting-name=retard][data-setting-choice=off]');
  assert.match(await page.locator('.settings').first().innerText(), /Aucune alerte de retard/, 'mise en garde affichée');
  assert.equal(await page.evaluate(() => state.reglages.retard), 'off');
  await page.click('nav [data-screen=palanquees]');
  await page.click('.action-bar [data-action=generate]');
  await page.evaluate(() => {
    Object.assign(currentOuting().pals[0], { hi: '10:00', dp: 45 });
    saveState();
    render();
  });
  const alert = page.locator('.group-card').first().locator('.finding', { hasText: 'Sortie prévue dépassée' });
  await page.clock.runFor(90 * 60_000); // 45 min de retard
  assert.equal(await alert.count(), 0, 'désactivée : aucune alerte');

  await openSettings(page);
  await page.click('[data-setting-name=retard][data-setting-choice="5"]');
  await page.click('nav [data-screen=palanquees]');
  assert.equal(await alert.count(), 1, 'réactivée : alerte affichée');
  assert.deepEqual(errors, []);
});

test('données d\'exemple après « Supprimer tous les plongeurs » : sorties remplacées seulement après confirmation, paramètres gardés', async (t) => {
  const { page, errors } = await open(t);
  const demoData = await page.evaluate(() => JSON.parse(JSON.stringify(state)));
  // En file://, le navigateur refuse de lire le fichier d'exemple : on le fournit comme le ferait le site.
  await page.evaluate((data) => { window.fetch = async () => ({ json: async () => data }); }, demoData);
  await page.click('nav [data-screen=plongeurs]');
  await chooseInMenu(page, 'delete-all-divers');
  await page.click('.dialog [data-dialog=confirm]');
  await openSettings(page);
  await page.click('[data-setting-name=ppo2][data-setting-choice="1.4"]');
  await page.evaluate(() => { state.sites = [{ id: 'gab', nom: 'La Gabinière', prof: 25, bateau: '' }]; currentOuting().site = 'Ma sortie'; saveState(); });

  await page.click('nav [data-screen=plongeurs]');
  await page.click('.action-bar [data-action=load-demo]');
  assert.match(await page.locator('.dialog').innerText(), /Remplacer les 1 sortie/, 'confirmation demandée');
  await page.click('.dialog [data-dialog=cancel]');
  assert.deepEqual(await page.evaluate(() => [state.divers.length, currentOuting().site]), [0, 'Ma sortie'], 'annulé : rien de remplacé');

  await page.click('.action-bar [data-action=load-demo]');
  await page.click('.dialog [data-dialog=confirm]');
  await page.waitForFunction(() => state.divers.length === 29);
  assert.deepEqual(await page.evaluate(() => [state.reglages.ppo2, state.sites.length]), [1.4, 1], 'paramètres et sites favoris gardés');
  assert.deepEqual(errors, []);
});
