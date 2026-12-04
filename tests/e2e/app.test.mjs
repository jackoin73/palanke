// Parcours complet dans un vrai navigateur : import, génération, déplacement, fiche.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const url = new URL('../../src/index.html', import.meta.url).href;
const demo = fileURLToPath(new URL('../../src/examples/plongeurs-exemple.json', import.meta.url));

test('parcours DP de bout en bout', async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  try {
    await page.goto(url);
    await page.setInputFiles('#import-file', demo);
    await page.click('.dialog [data-dialog=confirm]'); // « Remplacer toutes les données ? »
    await page.waitForSelector('[data-action=generate]');
    await page.click('[data-action=generate]');
    const n = await page.locator('.group-card').count();
    assert.ok(n >= 8, `palanquées générées : ${n}`);
    // déplacer un N1 dans une palanquée autonome doit la rendre non conforme
    await page.locator('.chip', { hasText: 'Marc Rousseau' }).click();
    await page.locator('.group-card', { has: page.locator('.group-kind', { hasText: 'autonome' }) }).first().click({ position: { x: 300, y: 60 } });
    assert.ok(await page.locator('.group-card.non-compliant', { hasText: 'Marc Rousseau' }).count() >= 1, 'erreur affichée');
    // glisser-déposer à la souris : un plongeur vers « À placer », puis comme guide d'une palanquée
    await page.setViewportSize({ width: 1280, height: 4000 }); // tout visible, hors des zones de défilement automatique
    await page.evaluate(() => scrollTo(0, 0));
    const drag = async (from, to) => {
      const a = await from.boundingBox(), b = await to.boundingBox();
      await page.mouse.move(a.x + 20, a.y + a.height / 2); await page.mouse.down();
      await page.mouse.move(a.x + 40, a.y + 30, { steps: 3 }); await page.mouse.move(b.x + 30, b.y + 20, { steps: 8 }); await page.mouse.up();
    };
    await drag(page.locator('.chip', { hasText: 'Tom Fournier' }), page.locator('[data-action=drop-in-pool]'));
    assert.equal(await page.locator('[data-action=drop-in-pool] .chip', { hasText: 'Tom Fournier' }).count(), 1, 'retiré dans « À placer »');
    await drag(page.locator('.chip', { hasText: 'Tom Fournier' }), page.locator('.group-card [data-leader-slot]').first());
    assert.equal(await page.locator('.group-card [data-leader-slot] .chip', { hasText: 'Tom Fournier' }).count(), 1, 'désigné encadrant');
    await page.click('[data-screen=fiche]');
    assert.match(await page.textContent('#safety-sheet'), /Fiche de sécurité/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
