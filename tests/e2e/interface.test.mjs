// Interface : choix contraints de la fiche plongeur, sortie, fiche de sécurité, smartphone, tactile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open } from './browser.mjs';

const btn = (page, attr, label) => page.locator(`.modal [${attr}]`, { hasText: new RegExp(`^${label}$`) });

test('fiche plongeur : choix contraints par le niveau', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-tab=divers]');
  await page.click('[data-act=edit]:not([data-id])');
  await btn(page, 'data-niv', 'N1').click();
  assert.ok(await btn(page, 'data-nx', 'PN-C confirmé').isDisabled(), 'N1 : PN-C grisé');
  assert.equal(await page.locator('.modal [data-enc]').count(), 0, 'N1 : pas de qualification d\'enseignant');
  await btn(page, 'data-nx', 'PN \\(≤ 40 %\\)').click();
  assert.equal(await page.locator('.modal [data-e=fnx]').count(), 0, 'N1 PN : pas de formation PN-C');
  await btn(page, 'data-niv', 'N2').click();
  assert.ok(!(await btn(page, 'data-nx', 'PN-C confirmé').isDisabled()), 'N2 : PN-C possible');
  assert.equal(await page.locator('.modal [data-enc]').count(), 2, 'N2 : Aucune / Initiateur');
  await btn(page, 'data-niv', 'MF1').click();
  assert.equal(await page.locator('.modal [data-enc]').count(), 0, 'MF1 : plus de qualification d\'enseignant séparée');
  await page.fill('.modal [data-e=nom]', 'Testeur');
  await page.locator('.modal [data-e=nom]').dispatchEvent('change');
  await page.click('[data-act=savediv]');
  const row = page.locator('.li', { hasText: 'TESTEUR' });
  assert.equal(await row.locator('.lv').innerText(), 'MF1', 'étiquette MF1 seule');
  assert.doesNotMatch(await row.innerText(), /N4 \/ GP/);
  await btn(page, 'data-flt', 'MF1').count();
  await page.locator('[data-flt=MF1]').click();
  assert.ok(await page.locator('.li', { hasText: 'TESTEUR' }).count() == 1, 'filtre MF1');
  assert.deepEqual(errors, []);
});

test('sortie : exploration ou formation, DP parmi les présents, DP en surface', async t => {
  const { page, errors } = await open(t);
  const row = n => page.locator('.li', { hasText: n });
  // seulement absent / Exploration / Formation, pour tous les niveaux
  for (const n of ['Camille André', 'Alex Muller', 'Paul Martin'])
    assert.deepEqual(await row(n).locator('[data-r]').evaluateAll(b => b.map(x => x.dataset.r)), ['', 'PE', 'ENS'], n);
  // DP : seuls les présents qualifiés sont proposés ; retirer le DP le désélectionne
  const dps = async () => (await page.locator('[data-dp]').allInnerTexts()).join('|');
  assert.match(await dps(), /Julie Petit/);
  await row('Julie Petit').locator('[data-r=""]').click();
  assert.doesNotMatch(await dps(), /Julie Petit/, 'DP absente plus proposée');
  assert.equal(await page.locator('[data-dp].on').count(), 0, 'DP désélectionnée');
  await row('Julie Petit').locator('[data-r=PE]').click();
  await page.locator('[data-dp]', { hasText: 'Julie Petit' }).click();
  await page.locator('[data-dps=S]').click();
  await page.click('[data-act=gen]');
  assert.equal(await page.locator('.pal', { hasText: 'Julie Petit' }).count(), 0, 'DP en surface : dans aucune palanquée');
  assert.deepEqual(errors, []);
});

test('fiche de sécurité : DP, palanquées, encadrants', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-act=gen]');
  const n = await page.locator('.pal').count();
  await page.click('[data-tab=fiche]');
  const f = await page.textContent('#fiche');
  assert.match(f, /Directeur de plongée : PETIT Julie – MF1/);
  const types = await page.locator('#fiche td.pn small').allInnerTexts();
  assert.equal(types.filter(Boolean).length, n, 'un bloc rempli par palanquée');
  const np = 1 + Math.max(0, Math.ceil((n - 4) / 5));
  assert.equal(types.length, 4 + (np - 1) * 5, 'complété par des blocs vierges : 4 en page 1, 5 sur les suivantes');
  for (const s of ['Formation', 'Baptême', 'Exploration autonome', 'Exploration encadrée', 'Guide', 'Moniteur']) assert.ok(f.includes(s), s);
  assert.deepEqual(errors, []);
});

test('smartphone : aucun débordement horizontal sur les 4 onglets', async t => {
  const { page, errors, shot } = await open(t, { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  await page.click('[data-act=gen]');
  // en mode mobile, innerWidth s'élargit quand la page déborde : on compare à la largeur de l'écran
  const over = () => page.evaluate(() => document.documentElement.scrollWidth - screen.width);
  // éléments qui dépassent l'écran et onglets recouverts, pour un message d'erreur explicite
  const diag = () => page.evaluate(() => {
    const W = screen.width, wide = [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > W + 1).slice(0, 5)
      .map(e => `${e.tagName}.${e.className} « ${e.textContent.trim().slice(0, 30)} » → ${Math.round(e.getBoundingClientRect().right)}px`);
    const hid = [...document.querySelectorAll('nav [data-tab]')].filter(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !b.contains(e); }).map(b => b.dataset.tab);
    return { W, sw: document.documentElement.scrollWidth, wide, hid };
  });
  const check = async name => { const d = await diag(); assert.ok(d.sw <= d.W && !d.hid.length, `${name} : ${JSON.stringify(d)}`); };
  await check('pal');
  for (const tab of ['divers', 'sortie', 'pal']) {
    try { await page.click(`[data-tab=${tab}]`, { timeout: 5000 }); }
    catch (e) { await shot(`smartphone-${tab}`); throw new Error(`clic sur l'onglet ${tab} impossible : ${JSON.stringify(await diag())}\n${e.message.split('\n').slice(0, 12).join('\n')}`); }
    assert.equal(await over(), 0, tab); await check(tab);
  }
  await page.click('[data-tab=divers]'); await page.locator('.li').first().click();
  assert.ok(await page.evaluate(() => { const m = document.querySelector('.modal .sheet'); return m.scrollWidth <= m.clientWidth; }), 'fiche plongeur');
  await page.click('[data-act=close]');
  await page.click('[data-tab=fiche]'); assert.equal(await over(), 0, 'fiche sécu (tableau défilable)');
  assert.deepEqual(errors, []);
});

test('tactile : appui long pour déplacer, glissement rapide pour défiler', async t => {
  const { page, ctx, errors } = await open(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.click('[data-act=gen]');
  const cdp = await ctx.newCDPSession(page), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type == 'touchEnd' ? [] : [{ x, y }] });
  const before = await page.evaluate(() => JSON.stringify(cur().pals));
  const c = await page.locator('.pal .chip').first().boundingBox();
  await T('touchStart', c.x + 30, c.y + 20);
  for (let i = 1; i <= 10; i++) await T('touchMove', c.x + 30, c.y + 20 - i * 30);
  await T('touchEnd');
  assert.equal(await page.evaluate(() => JSON.stringify(cur().pals)), before, 'glissement rapide : rien ne bouge');
  await page.waitForTimeout(1500); // fin du défilement par inertie
  await page.evaluate(() => scrollTo(0, 0));
  const a = await page.locator('.pal .chip', { hasText: 'Romain Blanc' }).boundingBox(), pool = await page.locator('[data-act=pool]').boundingBox();
  assert.ok(a.y + 20 < 700, 'plongeur visible');
  await T('touchStart', a.x + 30, a.y + 20);
  await page.waitForTimeout(500);
  await T('touchMove', a.x + 30, a.y);
  await T('touchMove', pool.x + 40, pool.y + 40);
  await T('touchEnd');
  assert.equal(await page.locator('[data-act=pool] .chip', { hasText: 'Romain Blanc' }).count(), 1, 'appui long : déplacé dans « À placer »');
  assert.deepEqual(errors, []);
});

test('sortie : profondeur du site et durée de référence reportées sur les palanquées', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-act=gen]');
  await page.click('[data-tab=sortie]');
  await page.fill('[data-s=duree]', '38'); await page.locator('[data-s=duree]').dispatchEvent('change');
  await page.fill('[data-s=prof]', '25'); await page.locator('[data-s=prof]').dispatchEvent('change');
  const P = await page.evaluate(() => cur().pals.map(p => ({ k: kind(p), pp: +p.pp, dp: +p.dp, max: cap(p, cur()) })));
  for (const p of P) { assert.equal(p.dp, 38, 'durée'); assert.ok(p.pp <= 25 && p.pp == p.max, JSON.stringify(p)); }
  assert.ok(P.some(p => p.pp == 25), 'au moins une palanquée à la profondeur du site');
  assert.deepEqual(errors, []);
});

test('fiche de sécurité : pages A4 fixes, 4 palanquées en page 1 puis 5, 6 lignes chacune, rien ne dépasse', async t => {
  const { page, errors } = await open(t);
  await page.click('[data-act=gen]');
  const n = await page.locator('.pal').count(), np = 1 + Math.max(0, Math.ceil((n - 4) / 5));
  await page.click('[data-tab=fiche]');
  assert.equal(await page.locator('#fiche .page').count(), np, 'nombre de pages');
  for (const [i, pg] of (await page.locator('#fiche .page').all()).entries()) {
    const per = i ? 5 : 4;
    assert.equal(await pg.locator('.pt tr.top').count(), per, `${per} palanquées en page ${i + 1} (vierges comprises)`);
    assert.equal(await pg.locator('.pt tr').count(), 1 + per * 6, '6 lignes par palanquée');
    assert.equal(await pg.locator('.fh').count(), i ? 0 : 1, 'en-tête seulement en page 1');
    assert.ok(await pg.evaluate(p => p.scrollHeight <= p.clientHeight + 1 && p.scrollWidth <= p.clientWidth + 1), 'contenu dans la page');
  }
  // impression avant la plongée : colonnes « effectué » vides
  assert.equal((await page.locator('#fiche .pt tr.top td[rowspan]:nth-last-child(-n+6)').allInnerTexts()).join('').trim(), '', 'paramètres réalisés vides');
  const pdf = await page.pdf({ preferCSSPageSize: true });
  assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, np, 'le PDF a exactement une page A4 par page de fiche');
  assert.deepEqual(errors, []);
});
