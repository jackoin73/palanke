// Sécurité : un fichier piégé (sortie partagée ou sauvegarde) ne peut pas exécuter de code dans l'appli.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open } from './browser.mjs';

/** Code injecté : s'il s'exécute, il crée window.__pirate<n>. */
const trap = (n) => `"><img src=x onerror="window.__pirate${n}=1">`;

const evilDiver = {
  id: 'a' + trap(1), nom: trap(2), prenom: trap(3), niv: trap(4), enc: trap(5), ext: [trap(6)], nx: trap(7),
  form: trap(8), fnx: false, dn: trap(9), caci: trap(10), tel: trap(11),
};
const evilOuting = {
  id: 's' + trap(12), date: trap(13), site: trap(14), n: trap(15), prof: trap(16), duree: trap(17), dp: evilDiver.id,
  bateau: trap(18), parts: { [evilDiver.id]: 'PE' },
  pals: [{ id: 'g' + trap(19), t: 'PE', g: null, m: [evilDiver.id], pp: trap(20), dp: trap(21), gaz: trap(22), hi: trap(23), hs: trap(24), pr: trap(25), dr: trap(26), pl: trap(27), der: false }],
};

/** Écrit un fichier JSON temporaire et renvoie son chemin. */
function tempFile(name, data) {
  const file = join(mkdtempSync(join(tmpdir(), 'palanke-')), name);
  writeFileSync(file, JSON.stringify(data));
  return file;
}

/** Parcourt tous les écrans (et la fiche du plongeur), puis renvoie les variables créées par le code injecté. */
async function visitAllScreens(page) {
  for (const screen of ['sortie', 'palanquees', 'fiche', 'plongeurs']) {
    await page.click(`nav [data-screen=${screen}]`);
  }
  await page.click('.list-row[data-action=edit-diver]');
  await page.click('[data-action=close-editor]');
  await page.waitForTimeout(100); // laisse aux images piégées le temps d'échouer
  return page.evaluate(() => Object.keys(window).filter((key) => key.startsWith('__pirate')));
}

test('sortie partagée piégée : importée sans exécuter de code', async (t) => {
  const { page, errors } = await open(t);
  await page.setInputFiles('#import-file', tempFile('piege.json', { palanke: 'sortie', version: 1, club: trap(0), sortie: evilOuting, divers: [evilDiver] }));
  await page.click('.dialog [data-dialog=confirm]');
  assert.deepEqual(await visitAllScreens(page), []);
  assert.deepEqual(errors, []);
});

test('sauvegarde piégée : restaurée sans exécuter de code', async (t) => {
  const { page, errors } = await open(t);
  await page.setInputFiles('#import-file', tempFile('piege.json', { club: trap(0), divers: [evilDiver], sorties: [evilOuting], cur: evilOuting.id }));
  await page.click('.dialog [data-dialog=confirm]');
  assert.deepEqual(await visitAllScreens(page), []);
  assert.match(await page.locator('.list-row .name').first().innerText(), /onerror/, 'le nom piégé est affiché comme du texte');
  assert.deepEqual(errors, []);
});

test('fichier qui n\'est pas une sauvegarde Palanké : message, données intactes', async (t) => {
  const { page, errors } = await open(t);
  for (const data of [{ divers: 'x' }, { palanke: 'sortie', divers: [], sortie: null }, []]) {
    await page.setInputFiles('#import-file', tempFile('autre.json', data));
    assert.match(await page.locator('.dialog').innerText(), /n'est pas une sauvegarde Palanké/);
    await page.click('.dialog [data-dialog=confirm]');
  }
  assert.equal(await page.evaluate(() => state.divers.length), 29);
  assert.deepEqual(errors, []);
});

test('politique de sécurité : un attribut onerror inséré dans la page ne s\'exécute pas', async (t) => {
  const { page, errors } = await open(t);
  const violations = [];
  page.on('console', (message) => /Content Security Policy/.test(message.text()) && violations.push(message.text()));
  await page.evaluate(() => {
    document.querySelector('main').insertAdjacentHTML('beforeend', '<img src="x" onerror="window.__pirate=1">');
  });
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(() => window.__pirate), undefined);
  assert.ok(violations.length, 'bloqué par la politique de sécurité');
  assert.deepEqual(errors, []);
});

test('tous les écrans : ni balise ni entité HTML affichées comme du texte (rien d\'échappé deux fois)', async (t) => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  // Caractères échappés par le gabarit html`…` : affichés tels quels, une seule fois échappés.
  await page.evaluate(() => {
    const outing = currentOuting();
    const diver = state.divers.find((other) => outing.pals.some((group) => group.m.includes(other.id) || group.g === other.id));
    diver.nom = "D'Artagnan & Cie";
    outing.site = 'Roche "Rouge" & Co';
    render();
  });
  const leaked = /<\/?[a-z][^>]*>|&(amp|lt|gt|quot|#39);/i;
  const visibleText = () => page.evaluate(() => document.body.innerText);
  for (const screen of ['sortie', 'palanquees', 'fiche', 'plongeurs']) {
    await page.click(`nav [data-screen=${screen}]`);
    assert.doesNotMatch(await visibleText(), leaked, `écran ${screen}`);
  }
  assert.match(await visibleText(), /D'ARTAGNAN & CIE/);
  await page.click('.list-row[data-action=edit-diver]');
  assert.doesNotMatch(await visibleText(), leaked, 'fiche d\'un plongeur');
  await page.click('[data-action=close-editor]');
  await page.click('nav [data-action=open-menu]');
  assert.doesNotMatch(await visibleText(), leaked, 'menu');
  await page.click('.action-menu [data-action=open-settings]');
  assert.doesNotMatch(await visibleText(), leaked, 'paramètres');
  assert.deepEqual(errors, []);
});
