// Écran Sortie : résumé sur téléphone, filtre des participants, « Tous présents / Tous absents ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { devices } from 'playwright';
import { open } from './browser.mjs';

const presentCount = (page) => page.evaluate(() => Object.keys(currentOuting().parts).length);

test('« Tous absents » (après confirmation) puis « Tous présents »', async (t) => {
  const { page, errors } = await open(t); // 29 plongeurs, tous présents
  await page.click('[data-action=generate]');
  await page.click('[data-screen=sortie]');
  assert.ok(await page.locator('[data-action=mark-all-present]').isDisabled(), 'tout le monde est déjà là');

  await page.click('[data-action=mark-all-absent]');
  assert.match(await page.locator('.dialog').innerText(), /29 participant\(s\) absents.*palanquées/s);
  await page.click('.dialog [data-dialog=cancel]');
  assert.equal(await presentCount(page), 29, 'annulé : rien ne change');

  await page.click('[data-action=mark-all-absent]');
  await page.click('.dialog [data-dialog=confirm]');
  assert.equal(await presentCount(page), 0);
  assert.equal(await page.evaluate(() => currentOuting().dp), '', 'plus de DP');
  assert.equal(await page.evaluate(() => currentOuting().pals.flatMap((g) => [g.g, ...g.m]).filter(Boolean).length), 0, 'palanquées vidées');
  assert.ok(await page.locator('[data-action=mark-all-absent]').isDisabled());

  await page.click('[data-action=mark-all-present]');
  assert.match(await page.locator('.dialog').innerText(), /Inscrire les 29 plongeur\(s\)/);
  await page.click('.dialog [data-dialog=cancel]');
  assert.equal(await presentCount(page), 0, 'annulé : rien ne change');
  await page.click('[data-action=mark-all-present]');
  await page.click('.dialog [data-dialog=confirm]');
  assert.equal(await presentCount(page), 29);
  assert.deepEqual(await page.evaluate(() => [...new Set(Object.values(currentOuting().parts))]), ['PE'], 'inscrits en exploration');
  assert.deepEqual(errors, []);
});

test('filtre des participants : tous, présents, absents', async (t) => {
  const { page, errors } = await open(t);
  await page.locator('.participant-row', { hasText: 'Camille André' }).locator('[data-activity=""]').click();
  await page.locator('.participant-row', { hasText: 'Luc Bernard' }).locator('[data-activity=""]').click();
  const rows = () => page.locator('.participant-row').count();
  assert.equal(await rows(), 29);
  await page.click('[data-participant-filter=present]');
  assert.equal(await rows(), 27);
  await page.click('[data-participant-filter=absent]');
  assert.deepEqual(await page.locator('.participant-row .name').allInnerTexts(), ['Camille André', 'Luc Bernard']);
  await page.locator('.participant-row', { hasText: 'Luc Bernard' }).locator('[data-activity=PE]').click();
  assert.deepEqual(await page.locator('.participant-row .name').allInnerTexts(), ['Camille André'], 'Luc présent : il quitte la liste des absents');
  await page.click('[data-participant-filter=""]');
  assert.equal(await rows(), 29);
  assert.deepEqual(errors, []);
});

test('smartphone : résumé de la sortie à la place des champs, « Modifier » les affiche', async (t) => {
  const { page, errors } = await open(t, { ...devices['iPhone 13'] });
  const form = page.locator('.outing-form');
  assert.ok(!(await form.isVisible()), 'champs repliés (site et DP renseignés)');
  assert.match(await page.locator('.outing-summary').innerText(), /Épave du Donator.*plongée 1.*40 m.*45 min.*DP : Julie Petit \(surface\)/s);
  const firstParticipant = await page.locator('.participant-row').first().boundingBox();
  assert.ok(firstParticipant.y < 844, `participants visibles dès l'ouverture (${Math.round(firstParticipant.y)} px)`);

  await page.click('[data-action=toggle-outing-form]');
  assert.ok(await form.isVisible());
  await page.fill('[data-outing-field=site]', 'Tombant');
  await page.locator('[data-outing-field=site]').blur();
  assert.ok(await form.isVisible(), 'reste ouvert pendant la saisie');
  await page.click('[data-action=toggle-outing-form]');
  assert.ok(!(await form.isVisible()));
  assert.match(await page.locator('.outing-summary').innerText(), /Tombant/);

  // Choix propre à chaque sortie : ouverts ici, la plongée suivante (même site, même DP) les montre repliés.
  await page.click('[data-action=toggle-outing-form]');
  await page.click('[data-action=next-dive]');
  assert.ok(!(await form.isVisible()), 'plongée suivante : champs repliés');
  await page.click('.outing-tabs [data-outing-id] >> nth=0');
  assert.ok(await form.isVisible(), 'retour à la 1re plongée : toujours ouverts');

  // Nouvelle sortie : champs ouverts pour la renseigner.
  await page.click('[data-action=new-outing]');
  assert.ok(await form.isVisible(), 'nouvelle sortie : champs ouverts');
  assert.match(await page.locator('.outing-summary').innerText(), /DP à choisir/);
  await page.fill('[data-outing-field=site]', 'Sec de la Croix');
  await page.locator('[data-outing-field=site]').blur();
  await page.locator('.participant-row', { hasText: 'Julie Petit' }).locator('[data-activity=PE]').click();
  await page.locator('[data-director]').first().click();
  assert.ok(await form.isVisible(), 'site et DP choisis : les champs restent ouverts pour finir la saisie');
  assert.doesNotMatch(await page.locator('.outing-summary').innerText(), /DP à choisir/);
  assert.deepEqual(errors, []);
});

test('ordinateur : champs de la sortie toujours affichés, pas de résumé', async (t) => {
  const { page, errors } = await open(t);
  assert.ok(await page.locator('.outing-form').isVisible());
  assert.ok(!(await page.locator('.outing-summary').isVisible()));
  assert.deepEqual(errors, []);
});
