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
    await page.setInputFiles('#imp', demo);
    await page.waitForSelector('[data-act=gen]');
    await page.click('[data-act=gen]');
    const n = await page.locator('.pal').count();
    assert.ok(n >= 8, `palanquées générées : ${n}`);
    // déplacer un N1 dans une palanquée autonome doit la rendre non conforme
    await page.locator('.chip', { hasText: 'Marc Rousseau' }).click();
    await page.locator('.pal', { has: page.locator('.seg .on', { hasText: 'Auto' }) }).first().click({ position: { x: 300, y: 60 } });
    assert.ok(await page.locator('.pal.err', { hasText: 'Marc Rousseau' }).count() >= 1, 'erreur affichée');
    await page.click('[data-tab=fiche]');
    assert.match(await page.textContent('#fiche'), /Fiche de sécurité/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
