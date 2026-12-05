// Interface : choix contraints de la fiche plongeur, sortie, fiche de sécurité, smartphone, tactile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open } from './browser.mjs';

const btn = (page, attr, label) => page.locator(`.modal [${attr}]`, { hasText: new RegExp(`^${label}$`) });

test('fiche plongeur : choix contraints par le niveau', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-screen=plongeurs]');
  await page.click('[data-action=edit-diver]:not([data-diver-id])');
  await btn(page, 'data-level', 'N1').click();
  assert.ok(await btn(page, 'data-nitrox', 'PN-C confirmé').isDisabled(), 'N1 : PN-C grisé');
  assert.equal(await page.locator('.modal [data-teaching]').count(), 0, 'N1 : pas de qualification d\'enseignant');
  await btn(page, 'data-nitrox', 'PN \\(≤ 40 %\\)').click();
  assert.equal(await page.locator('.modal [data-diver-field=fnx]').count(), 0, 'N1 PN : pas de formation PN-C');
  await btn(page, 'data-level', 'N2').click();
  assert.ok(!(await btn(page, 'data-nitrox', 'PN-C confirmé').isDisabled()), 'N2 : PN-C possible');
  assert.equal(await page.locator('.modal [data-teaching]').count(), 2, 'N2 : Aucune / Initiateur');
  await btn(page, 'data-level', 'MF1').click();
  assert.equal(await page.locator('.modal [data-teaching]').count(), 0, 'MF1 : plus de qualification d\'enseignant séparée');
  await page.fill('.modal [data-diver-field=nom]', 'Testeur');
  await page.locator('.modal [data-diver-field=nom]').dispatchEvent('change');
  await page.click('[data-action=save-diver]');
  const row = page.locator('.list-row', { hasText: 'TESTEUR' });
  assert.equal(await row.locator('.badge').innerText(), 'MF1', 'étiquette MF1 seule');
  assert.doesNotMatch(await row.innerText(), /N4 \/ GP/);
  await btn(page, 'data-level-filter', 'MF1').count();
  await page.locator('[data-level-filter=MF1]').click();
  assert.ok(await page.locator('.list-row', { hasText: 'TESTEUR' }).count() == 1, 'filtre MF1');
  assert.deepEqual(errors, []);
});

test('sortie : exploration ou formation, DP parmi les présents, DP en surface', async t => {
  const { page, errors } = await open(t);
  const row = n => page.locator('.list-row', { hasText: n });
  // seulement absent / Exploration / Formation, pour tous les niveaux
  for (const n of ['Camille André', 'Alex Muller', 'Paul Martin'])
    assert.deepEqual(await row(n).locator('[data-activity]').evaluateAll(b => b.map(x => x.dataset.activity)), ['', 'PE', 'ENS'], n);
  // DP : seuls les présents qualifiés sont proposés ; retirer le DP le désélectionne
  const dps = async () => (await page.locator('[data-director]').allInnerTexts()).join('|');
  assert.match(await dps(), /Julie Petit/);
  await row('Julie Petit').locator('[data-activity=""]').click();
  assert.doesNotMatch(await dps(), /Julie Petit/, 'DP absente plus proposée');
  assert.equal(await page.locator('[data-director].active').count(), 0, 'DP désélectionnée');
  await row('Julie Petit').locator('[data-activity=PE]').click();
  await page.locator('[data-director]', { hasText: 'Julie Petit' }).click();
  await page.locator('[data-director-mode=S]').click();
  await page.click('[data-action=generate]');
  assert.equal(await page.locator('.group-card', { hasText: 'Julie Petit' }).count(), 0, 'DP en surface : dans aucune palanquée');
  assert.deepEqual(errors, []);
});

test('fiche de sécurité : DP, palanquées, encadrants', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  const n = await page.locator('.group-card').count();
  await page.click('[data-screen=fiche]');
  const f = await page.textContent('#safety-sheet');
  assert.match(f, /Directeur de plongée : PETIT Julie – MF1/);
  const types = await page.locator('#safety-sheet td.group-cell small').allInnerTexts();
  assert.equal(types.filter(Boolean).length, n, 'un bloc rempli par palanquée');
  const np = 1 + Math.max(0, Math.ceil((n - 4) / 5));
  assert.equal(types.length, 4 + (np - 1) * 5, 'complété par des blocs vierges : 4 en page 1, 5 sur les suivantes');
  for (const s of ['Formation', 'Baptême', 'Exploration autonome', 'Exploration encadrée', 'Guide', 'Moniteur']) assert.ok(f.includes(s), s);
  assert.deepEqual(errors, []);
});

test('smartphone : aucun débordement horizontal sur les 4 onglets', async t => {
  const { page, errors, shot } = await open(t, { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  await page.click('[data-action=generate]');
  // en mode mobile, innerWidth s'élargit quand la page déborde : on compare à la largeur de l'écran
  const over = () => page.evaluate(() => document.documentElement.scrollWidth - screen.width);
  // éléments qui dépassent l'écran et onglets recouverts, pour un message d'erreur explicite
  const diag = () => page.evaluate(() => {
    const W = screen.width, wide = [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > W + 1).slice(0, 5)
      .map(e => `${e.tagName}.${e.className} « ${e.textContent.trim().slice(0, 30)} » → ${Math.round(e.getBoundingClientRect().right)}px`);
    const hid = [...document.querySelectorAll('nav [data-screen]')].filter(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !b.contains(e); }).map(b => b.dataset.screen);
    return { W, sw: document.documentElement.scrollWidth, wide, hid };
  });
  const check = async name => { const d = await diag(); assert.ok(d.sw <= d.W && !d.hid.length, `${name} : ${JSON.stringify(d)}`); };
  await check('palanquees');
  for (const tab of ['plongeurs', 'sortie', 'palanquees']) {
    try { await page.click(`[data-screen=${tab}]`, { timeout: 5000 }); }
    catch (e) { await shot(`smartphone-${tab}`); throw new Error(`clic sur l'onglet ${tab} impossible : ${JSON.stringify(await diag())}\n${e.message.split('\n').slice(0, 12).join('\n')}`); }
    assert.equal(await over(), 0, tab); await check(tab);
  }
  await page.click('[data-screen=plongeurs]'); await page.locator('.list-row').first().click();
  assert.ok(await page.evaluate(() => { const m = document.querySelector('.modal .panel'); return m.scrollWidth <= m.clientWidth; }), 'fiche plongeur');
  await page.click('[data-action=close-editor]');
  await page.click('[data-screen=fiche]'); assert.equal(await over(), 0, 'fiche sécu (tableau défilable)');
  assert.deepEqual(errors, []);
});

test('tactile : appui long pour déplacer, glissement rapide pour défiler', async t => {
  const { page, ctx, errors } = await open(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.click('[data-action=generate]');
  const cdp = await ctx.newCDPSession(page), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchEnd' ? [] : [{ x, y }] });
  const before = await page.evaluate(() => JSON.stringify(currentOuting().pals));
  const c = await page.locator('.group-card .chip').first().boundingBox();
  await T('touchStart', c.x + 30, c.y + 20);
  for (let i = 1; i <= 10; i++) await T('touchMove', c.x + 30, c.y + 20 - i * 30);
  await T('touchEnd');
  assert.equal(await page.evaluate(() => JSON.stringify(currentOuting().pals)), before, 'glissement rapide : rien ne bouge');
  await page.waitForTimeout(1500); // fin du défilement par inertie
  await page.evaluate(() => scrollTo(0, 0));
  const a = await page.locator('.group-card .chip', { hasText: 'Romain Blanc' }).boundingBox(), pool = await page.locator('[data-action=drop-in-pool]').boundingBox();
  assert.ok(a.y + 20 < 700, 'plongeur visible');
  await T('touchStart', a.x + 30, a.y + 20);
  await page.waitForTimeout(500);
  await T('touchMove', a.x + 30, a.y);
  await T('touchMove', pool.x + 40, pool.y + 40);
  await T('touchEnd');
  assert.equal(await page.locator('[data-action=drop-in-pool] .chip', { hasText: 'Romain Blanc' }).count(), 1, 'appui long : déplacé dans « À placer »');
  assert.deepEqual(errors, []);
});

test('sortie : profondeur du site et durée de référence reportées sur les palanquées', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  await page.click('[data-screen=sortie]');
  await page.fill('[data-outing-field=duree]', '38'); await page.locator('[data-outing-field=duree]').dispatchEvent('change');
  await page.fill('[data-outing-field=prof]', '25'); await page.locator('[data-outing-field=prof]').dispatchEvent('change');
  const P = await page.evaluate(() => currentOuting().pals.map(p => ({ k: groupKind(p), pp: +p.pp, dp: +p.dp, max: reachableDepth(p, currentOuting()) })));
  for (const p of P) { assert.equal(p.dp, 38, 'durée'); assert.ok(p.pp <= 25 && p.pp == p.max, JSON.stringify(p)); }
  assert.ok(P.some(p => p.pp == 25), 'au moins une palanquée à la profondeur du site');
  assert.deepEqual(errors, []);
});

test('fiche de sécurité : pages A4 fixes, 4 palanquées en page 1 puis 5, 6 lignes chacune, rien ne dépasse', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  const n = await page.locator('.group-card').count(), np = 1 + Math.max(0, Math.ceil((n - 4) / 5));
  await page.click('[data-screen=fiche]');
  assert.equal(await page.locator('#safety-sheet .sheet-page').count(), np, 'nombre de pages');
  for (const [i, pg] of (await page.locator('#safety-sheet .sheet-page').all()).entries()) {
    const per = i ? 5 : 4;
    assert.equal(await pg.locator('.sheet-table tr.group-start').count(), per, `${per} palanquées en page ${i + 1} (vierges comprises)`);
    assert.equal(await pg.locator('.sheet-table tr').count(), 1 + per * 6, '6 lignes par palanquée');
    assert.equal(await pg.locator('.sheet-header').count(), i ? 0 : 1, 'en-tête seulement en page 1');
    assert.ok(await pg.evaluate(p => p.scrollHeight <= p.clientHeight + 1 && p.scrollWidth <= p.clientWidth + 1), 'contenu dans la page');
  }
  // impression avant la plongée : colonnes « effectué » vides
  assert.equal((await page.locator('#safety-sheet .sheet-table tr.group-start td[rowspan]:nth-last-child(-n+6)').allInnerTexts()).join('').trim(), '', 'paramètres réalisés vides');
  const pdf = await page.pdf({ preferCSSPageSize: true });
  assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, np, 'le PDF a exactement une page A4 par page de fiche');
  assert.deepEqual(errors, []);
});

test('pas de « Moyens de secours » sur la sortie ni sur la fiche de sécurité', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  await page.click('[data-screen=sortie]');
  assert.equal(await page.locator('[data-outing-field=secours]').count(), 0, 'pas de champ sur la sortie');
  assert.doesNotMatch(await page.textContent('main'), /Moyens de secours/i, 'écran Sortie');
  await page.click('[data-screen=fiche]');
  assert.doesNotMatch(await page.textContent('#safety-sheet'), /Moyens de secours/i, 'fiche de sécurité');
  assert.deepEqual(errors, []);
});

test('fiche de sécurité : place pour la signature du DP, loin du bord de la page', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  await page.click('[data-screen=fiche]');
  for (const sheetPage of await page.locator('#safety-sheet .sheet-page').all()) {
    const room = await sheetPage.evaluate((p) => {
      const label = p.querySelector('.sheet-signature b').getBoundingClientRect();
      const mm = p.querySelector('.sheet-table').getBoundingClientRect().width / 281;
      return (p.querySelector('.sheet-table').getBoundingClientRect().right - label.right) / mm;
    });
    assert.ok(room >= 50, `au moins 5 cm pour signer à droite du libellé (obtenu ${Math.round(room)} mm)`);
  }
  assert.deepEqual(errors, []);
});

test('boîtes de dialogue de l\'appli à la place des fenêtres du navigateur', async t => {
  const { page, errors } = await open(t);
  const nativeDialogs = [];
  page.on('dialog', d => nativeDialogs.push(d.message()));
  const dialog = page.locator('.dialog');
  await page.click('[data-action=generate]');
  const groups = await page.locator('.group-card').count();

  // Annuler : rien ne change
  await page.locator('.group-card').first().locator('[data-action=delete-group]').click();
  assert.match(await dialog.innerText(), /Supprimer la palanquée P1/);
  await dialog.locator('[data-dialog=cancel]').click();
  assert.equal(await dialog.count(), 0, 'boîte fermée');
  assert.equal(await page.locator('.group-card').count(), groups, 'annuler : palanquée conservée');

  // Échap : annule aussi
  await page.locator('.group-card').first().locator('[data-action=delete-group]').click();
  await page.keyboard.press('Escape');
  assert.equal(await dialog.count(), 0, 'Échap ferme la boîte');
  assert.equal(await page.locator('.group-card').count(), groups, 'Échap : palanquée conservée');

  // Valider : supprimée
  await page.locator('.group-card').first().locator('[data-action=delete-group]').click();
  await dialog.locator('[data-dialog=confirm]', { hasText: 'Supprimer' }).click();
  assert.equal(await page.locator('.group-card').count(), groups - 1, 'valider : palanquée supprimée');

  // Message simple : un seul bouton
  await page.click('[data-screen=plongeurs]');
  await page.click('[data-action=edit-diver]:not([data-diver-id])');
  await page.click('[data-action=save-diver]');
  assert.match(await dialog.innerText(), /nom/);
  assert.equal(await dialog.locator('button').count(), 1, 'message : bouton OK seul');
  await dialog.locator('button').click();
  assert.equal(await page.locator('.modal').count(), 1, 'la fiche plongeur reste ouverte');

  assert.deepEqual(nativeDialogs, [], 'aucune fenêtre du navigateur');
  assert.deepEqual(errors, []);
});

test('fiche de sécurité : barre d\'actions réduite au bouton Imprimer / PDF', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  await page.click('[data-screen=fiche]');
  assert.equal((await page.locator('.action-bar').innerText()).trim(), 'Imprimer / PDF');
  assert.deepEqual(errors, []);
});

test('génération : uniquement des palanquées conformes ; « Compléter » garde les palanquées faites à la main', async t => {
  const { page, errors } = await open(t);
  const pool = page.locator('[data-action=drop-in-pool]');

  // Générer : aucune palanquée non conforme, le plongeur au CACI expiré reste à placer
  await page.click('[data-action=generate]');
  assert.equal(await page.locator('.group-card.non-compliant').count(), 0, 'aucune palanquée non conforme');
  assert.deepEqual(await pool.locator('.chip .name').allInnerTexts(), ['Camille André']);
  assert.match(await pool.innerText(), /CACI expiré/);

  // Repartir de zéro : une palanquée composée à la main (deux N3 autonomes), puis Compléter
  await page.evaluate(() => { currentOuting().pals = []; saveState(); render(); });
  assert.equal(await page.locator('[data-action=complete-groups]').count(), 0, 'pas de « Compléter » sans palanquée');
  await page.click('[data-action=add-group]');
  for (const name of ['Hugo Moreau', 'Emma Lefebvre']) {
    await pool.locator('.chip', { hasText: name }).click();
    await page.locator('.group-card').first().click({ position: { x: 300, y: 60 } });
  }
  await page.click('[data-action=complete-groups]');

  const mine = page.locator('.group-card').first();
  assert.deepEqual((await mine.locator('.chip .name').allInnerTexts()).map(n => n.replace('★', '').trim()), ['Hugo Moreau', 'Emma Lefebvre'], 'palanquée faite à la main inchangée');
  assert.ok(await page.locator('.group-card').count() > 5, 'nouvelles palanquées pour les autres');
  assert.equal(await page.locator('.group-card.non-compliant').count(), 0, 'toutes conformes');
  assert.deepEqual(await pool.locator('.chip .name').allInnerTexts(), ['Camille André'], 'seul le CACI expiré reste à placer');
  assert.deepEqual(errors, []);
});

test('partager une sortie : fichier exporté puis réimporté avec ses palanquées', async t => {
  const { page, errors } = await open(t);
  const dialog = page.locator('.dialog');
  await page.click('[data-action=generate]');
  const groups = await page.evaluate(() => JSON.stringify(currentOuting().pals));
  await page.click('[data-screen=sortie]');

  // Exporter
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-action=share-outing]')]);
  assert.match(download.suggestedFilename(), /^palanquees-\d{4}-\d\d-\d\d-.+-p\d+\.json$/);
  const file = await download.path();

  // Supprimer la sortie, puis l'importer : elle revient avec ses palanquées
  await page.click('[data-action=delete-outing]');
  await dialog.locator('[data-dialog=confirm]').click();
  assert.equal(await page.evaluate(() => state.sorties.length), 0);
  await page.setInputFiles('#import-file', file);
  assert.match(await dialog.innerText(), /Ajouter la sortie/);
  await dialog.locator('[data-dialog=confirm]').click();
  assert.equal(await page.evaluate(() => JSON.stringify(currentOuting().pals)), groups, 'mêmes palanquées');
  assert.equal(await page.locator('nav [data-screen=palanquees].active').count(), 1, 'écran Palanquées affiché');
  assert.equal(await page.evaluate(() => state.divers.length), 29, 'aucun plongeur en double');

  // Réimporter le même fichier : remplacement proposé
  await page.setInputFiles('#import-file', file);
  assert.match(await dialog.innerText(), /existe déjà/);
  await dialog.locator('[data-dialog=cancel]').click();
  assert.equal(await page.evaluate(() => state.sorties.length), 1);
  assert.deepEqual(errors, []);
});

test('palanquée faite à la main sans encadrant : débutant et N1 non conformes, encadrant réclamé', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-screen=palanquees]');
  await page.click('[data-action=add-group]');
  const card = page.locator('.group-card').first();
  for (const name of ['Alex Muller', 'Sarah Fontaine']) {
    await page.locator('[data-action=drop-in-pool] .chip', { hasText: name }).click();
    await card.click({ position: { x: 300, y: 60 } });
  }
  assert.equal(await page.locator('.group-card.non-compliant').count(), 1, 'non conforme');
  assert.match(await card.innerText(), /Aucun enseignant/);
  assert.doesNotMatch(await card.locator('.group-kind').innerText(), /autonome/i, 'pas présentée comme autonome');
  assert.deepEqual(errors, []);
});

test('smartphone, sortie : le choix d\'activité ne bouge pas quand on le change ; barre d\'actions compacte', async t => {
  const { page, errors } = await open(t, { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  const boxes = async () => page.locator('.participant-row .segmented').evaluateAll(list => list.map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; }));
  const all = await boxes();
  assert.equal(new Set(all.map(String)).size, 1, `même position et même largeur pour tous : ${JSON.stringify([...new Set(all.map(String))])}`);
  const row = () => page.locator('.participant-row', { hasText: 'Pierre Lemoine' });
  const before = await row().locator('.segmented').boundingBox();
  await row().locator('[data-activity=ENS]').click();
  const after = await row().locator('.segmented').boundingBox();
  assert.deepEqual([after.x, after.width], [before.x, before.width], 'position et largeur inchangées');
  // Barre d'actions : « + » et « − » à la place de « Plongée suivante » et « Supprimer », deux lignes au plus
  assert.equal(await page.locator('.action-bar [aria-label="Plongée suivante"]').innerText(), '+');
  assert.equal(await page.locator('.action-bar [aria-label="Supprimer la sortie"]').innerText(), '−');
  const barHeight = await page.locator('.action-bar').evaluate(e => e.getBoundingClientRect().height);
  assert.ok(barHeight < 140, `barre d'actions sur deux lignes au plus (${barHeight} px)`);
  assert.deepEqual(errors, []);
});

test('smartphone, sortie : barre d\'actions sur une seule ligne', async t => {
  const { page, errors } = await open(t, { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  const tops = await page.locator('.action-bar button').evaluateAll(list => list.map(b => Math.round(b.getBoundingClientRect().top)));
  assert.equal(tops.length, 4, '+, −, Partager, Générer');
  assert.equal(new Set(tops).size, 1, `boutons sur la même ligne : ${tops}`);
  assert.equal((await page.locator('[data-action=generate]').innerText()).trim(), 'Générer →');
  assert.ok(await page.evaluate(() => [...document.querySelectorAll('.action-bar button')].every(b => b.scrollWidth <= b.clientWidth + 1)), 'texte des boutons non coupé');
  assert.deepEqual(errors, []);
});

test('fiche de sécurité imprimée en portrait (téléphone) : chaque page tournée, rien ne dépasse', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  const n = await page.locator('.group-card').count(), np = 1 + Math.max(0, Math.ceil((n - 4) / 5));
  await page.click('[data-screen=fiche]');
  // Navigateur qui imprime en portrait malgré « A4 landscape » : zone imprimable A4 portrait (194 × 281 mm).
  await page.addStyleTag({ content: '@page { size: A4 portrait !important; }' });
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: Math.floor(194 * 96 / 25.4), height: Math.floor(281 * 96 / 25.4) });
  const overflow = await page.evaluate(() => [...document.querySelectorAll('#safety-sheet .sheet-page')].map(p => {
    const page = p.getBoundingClientRect(), content = p.querySelector('.sheet-content').getBoundingClientRect();
    return Math.max(content.right - page.right, content.bottom - page.bottom, page.left - content.left, page.top - content.top);
  }));
  assert.ok(overflow.every(o => o <= 1), `contenu dans la page portrait (dépassement en px : ${overflow})`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'rien ne dépasse à droite');
  const pdf = await page.pdf({ preferCSSPageSize: true });
  assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, np, 'une feuille par page de fiche');
  assert.deepEqual(errors, []);
});

test('fiche de sécurité en portrait : 7 palanquées par page, 6 lignes chacune, A4 portrait, choix retenu', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  const n = await page.locator('.group-card').count(), np = 1 + Math.max(0, Math.ceil((n - 7) / 7));
  await page.click('[data-screen=fiche]');
  await page.click('[data-sheet-orientation=portrait]');
  assert.equal(await page.locator('#safety-sheet .sheet-page').count(), np, 'nombre de pages');
  for (const [i, pg] of (await page.locator('#safety-sheet .sheet-page').all()).entries()) {
    assert.equal(await pg.locator('.sheet-table tr.group-start').count(), 7, `7 palanquées en page ${i + 1} (vierges comprises)`);
    assert.equal(await pg.locator('.sheet-table tr').count(), 1 + 7 * 6, '6 lignes par palanquée');
    assert.equal(await pg.locator('.sheet-header').count(), i ? 0 : 1, 'en-tête seulement en page 1');
    assert.ok(await pg.evaluate(p => p.scrollHeight <= p.clientHeight + 1 && p.scrollWidth <= p.clientWidth + 1), 'contenu dans la page');
    const size = await pg.evaluate(p => [p.clientWidth, p.clientHeight]);
    assert.ok(size[0] < size[1], 'page en hauteur');
  }
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  assert.equal((pdf.match(/\/Type\s*\/Page[^s]/g) || []).length, np, 'une page A4 par page de fiche');
  const [, w, h] = pdf.match(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/);
  assert.ok(+w < +h, `PDF en portrait (${w} × ${h})`);
  // Choix enregistré ; retour au paysage : 4 palanquées en page 1
  assert.equal(await page.evaluate(() => state.sheetOrientation), 'portrait');
  await page.click('[data-sheet-orientation=paysage]');
  assert.equal(await page.locator('#safety-sheet .sheet-page').first().locator('tr.group-start').count(), 4);
  assert.deepEqual(errors, []);
});

test('fiche de sécurité : sans colonnes Gaz ni Fonction, encadrant mis en évidence, mélange non indiqué', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  await page.evaluate(() => { currentOuting().pals[0].gaz = 32; saveState(); });
  await page.click('[data-screen=fiche]');
  for (const orientation of ['paysage', 'portrait']) {
    await page.click(`[data-sheet-orientation=${orientation}]`);
    const headers = await page.locator('#safety-sheet .sheet-page').first().locator('th').allInnerTexts();
    assert.ok(!headers.some(h => /^(Gaz|Fonction)$/.test(h.trim())), `${orientation} : pas de colonnes Gaz ni Fonction (${headers})`);
    const leader = page.locator('#safety-sheet tr.group-start.leader').first();
    assert.match(await leader.innerText(), /· (Moniteur|Guide|Enseignant)/, 'fonction à côté du nom de l\'encadrant');
    const [leaderStyle, memberStyle] = await page.evaluate(() => {
      const style = td => { const s = getComputedStyle(td); return [s.backgroundColor, s.fontWeight].join(' '); };
      const start = document.querySelector('#safety-sheet tr.group-start.leader');
      return [style(start.querySelector('td:not([rowspan])')), style(start.nextElementSibling.querySelector('td'))];
    });
    assert.notEqual(leaderStyle, memberStyle, 'ligne de l\'encadrant distincte des autres');
    assert.doesNotMatch(await page.locator('#safety-sheet').innerText(), /Nx\s*32/, 'mélange non indiqué sur la fiche');
  }
  assert.deepEqual(errors, []);
});

test('« Compléter » replace un plongeur retiré d\'une palanquée', async t => {
  const { page, errors } = await open(t);
  const pool = page.locator('[data-action=drop-in-pool]');
  await page.click('[data-action=generate]');
  await page.locator('.group-card .chip', { hasText: 'Léa Roux' }).click();
  await pool.click({ position: { x: 20, y: 20 } });
  assert.equal(await pool.locator('.chip', { hasText: 'Léa Roux' }).count(), 1, 'retirée dans « À placer »');
  await page.click('[data-action=complete-groups]');
  assert.deepEqual(await pool.locator('.chip .name').allInnerTexts(), ['Camille André'], 'replacée ; seul le CACI expiré reste');
  assert.equal(await page.locator('.group-card.non-compliant').count(), 0);
  assert.deepEqual(errors, []);
});

test('version de test : numéro affiché dans l\'encart en haut à droite', async t => {
  const { page, errors } = await open(t);
  const banner = () => page.evaluate(() => getComputedStyle(document.documentElement, '::after').content);
  await page.evaluate(() => { document.documentElement.classList.add('dev'); document.documentElement.dataset.version = '1.0.0+dev.3'; });
  assert.equal(await banner(), '"VERSION DE TEST 1.0.0+dev.3"');
  assert.equal(await page.evaluate(() => appVersion()), '', 'pas de numéro en local (non remplacé au déploiement)');
  assert.deepEqual(errors, []);
});

test('fiche de sécurité : une palanquée de plus de 6 lignes (dérogation) n\'est jamais coupée', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-action=generate]');
  // P1 : 9 plongeurs + l'encadrant, sous dérogation du DP.
  const names = await page.evaluate(() => {
    const outing = currentOuting();
    const moved = outing.pals.slice(1).flatMap(group => group.m).slice(0, 9 - outing.pals[0].m.length);
    outing.pals.forEach(group => { group.m = group.m.filter(id => !moved.includes(id)); });
    outing.pals[0].m.push(...moved);
    outing.pals[0].der = true;
    saveState();
    return outing.pals.flatMap(group => [group.g, ...group.m]).filter(Boolean).map(id => findDiver(id).nom.toUpperCase());
  });
  await page.click('[data-screen=fiche]');
  for (const orientation of ['paysage', 'portrait']) {
    await page.click(`[data-sheet-orientation=${orientation}]`);
    const overflow = await page.evaluate(() => [...document.querySelectorAll('.sheet-page')].filter(p => p.querySelector('.sheet-content').scrollHeight > p.clientHeight).length);
    assert.equal(overflow, 0, `${orientation} : aucune page ne déborde`);
    const sheet = await page.locator('#safety-sheet').innerText();
    for (const name of names) assert.ok(sheet.includes(name), `${orientation} : ${name} sur la fiche`);
  }
  assert.deepEqual(errors, []);
});
