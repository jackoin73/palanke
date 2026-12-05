// Hors-ligne (service worker) : production et version de test servies par le même site, comme sur GitHub Pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { chromium } from 'playwright';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const SOURCE = new URL('../../src/', import.meta.url);

/**
 * Petit serveur : src/ publié à la fois sous /palanke/ (production) et /palanke/dev/ (version de test).
 * `delay` (ms) ralentit toutes les réponses (réseau faible) ; `version` remplace les numéros de version
 * de sw.js et js/version.js, comme au déploiement.
 */
async function startServer(t) {
  const options = { delay: 0, version: 'v1' };
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://x').pathname.replace(/^\/palanke\/(dev\/)?/, '') || 'index.html';
    await new Promise((resolve) => setTimeout(resolve, options.delay));
    try {
      let body = await readFile(new URL(path.endsWith('/') ? path + 'index.html' : path, SOURCE));
      if (/(^|\/)(sw|version)\.js$/.test(path)) body = String(body).replace(/__(APP_)?VERSION__/g, options.version);
      response.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html' }).end(body);
    } catch {
      response.writeHead(404).end('introuvable');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  return { base: `http://127.0.0.1:${server.address().port}/palanke/`, options };
}

/** Ouvre une page et attend qu'elle soit contrôlée par son service worker (fichiers en cache). */
async function openControlled(context, address) {
  const page = await context.newPage();
  await page.goto(address);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  return page;
}

test('hors-ligne : la production reste disponible après avoir ouvert la version de test', { timeout: 60_000 }, async (t) => {
  const { base } = await startServer(t);
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  t.after(() => browser.close());
  const context = await browser.newContext();
  const errors = [];
  context.on('weberror', (error) => errors.push(error.error().message));

  const prod = await openControlled(context, base);
  await openControlled(context, base + 'dev/');
  const names = await prod.evaluate(() => caches.keys());
  assert.equal(names.length, 2, `un cache pour chaque version (${names})`);

  await context.setOffline(true);
  await prod.reload();
  await prod.waitForSelector('nav [data-screen=plongeurs].active');
  assert.ok(await prod.evaluate(() => typeof cleanAppState === 'function'), 'appli complète servie sans réseau');
  assert.deepEqual(errors, []);
});

test('hors-ligne : réseau très lent, la copie en cache est servie sans attendre', { timeout: 60_000 }, async (t) => {
  const { base, options } = await startServer(t);
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  t.after(() => browser.close());
  const context = await browser.newContext();
  const page = await openControlled(context, base);

  options.delay = 60_000;
  const start = Date.now();
  await page.reload();
  await page.waitForSelector('nav [data-screen=plongeurs].active');
  assert.ok(Date.now() - start < 15_000, `ouverte en ${Date.now() - start} ms`);
  options.delay = 0;
});

test('hors-ligne : une page d\'erreur du serveur ne remplace pas le fichier en cache', { timeout: 60_000 }, async (t) => {
  const { base } = await startServer(t);
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  t.after(() => browser.close());
  const context = await browser.newContext();
  const page = await openControlled(context, base);
  const status = await page.evaluate(async () => (await fetch('absent.js')).status);
  assert.equal(status, 404);
  assert.equal(await page.evaluate(async () => !!(await caches.match('absent.js'))), false);
});

test('mise à jour : la nouvelle version s\'installe en arrière-plan puis l\'appli se recharge d\'elle-même', { timeout: 60_000 }, async (t) => {
  const { base, options } = await startServer(t);
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  t.after(() => browser.close());
  const context = await browser.newContext();
  const page = await openControlled(context, base);
  assert.equal(await page.evaluate(() => appVersion()), 'v1');

  options.version = 'v2'; // déploiement d'une nouvelle version
  await page.reload(); // encore la v1 (cache), mais le navigateur découvre la v2 et l'installe
  await page.waitForURL(base); // rechargement automatique
  const deadline = Date.now() + 20_000;
  let version;
  while (version !== 'v2' && Date.now() < deadline) {
    version = await page.evaluate(() => appVersion()).catch(() => null); // page en cours de rechargement
    await page.waitForTimeout(200);
  }
  assert.equal(version, 'v2', 'nouvelle version utilisée sans action du DP');
});

test('mise à jour pendant une saisie : rechargement reporté à la fin de la saisie, même écran rouvert', { timeout: 60_000 }, async (t) => {
  const { base, options } = await startServer(t);
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  t.after(() => browser.close());
  const context = await browser.newContext();
  const page = await openControlled(context, base);
  await page.click('[data-action=load-demo]');
  await page.waitForFunction(() => state.divers.length);
  await page.click('nav [data-screen=palanquees]');
  await page.click('[data-action=generate]');
  const steps = '.group-card >> nth=0 >> [data-group-field=pl]';
  await page.click(steps);
  await page.keyboard.type('3 min à 3 m');

  await page.evaluate(() => {
    window.pageBeforeUpdate = true; // disparaît si la page se recharge
    navigator.serviceWorker.addEventListener('controllerchange', () => (window.updateInstalled = true));
  });
  options.version = 'v2';
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
  await page.waitForFunction(() => window.updateInstalled, null, { timeout: 20_000 });
  await page.waitForTimeout(3_000);
  assert.ok(await page.evaluate(() => window.pageBeforeUpdate), 'pas de rechargement pendant la saisie');
  assert.equal(await page.inputValue(steps), '3 min à 3 m');

  await page.locator(steps).blur(); // fin de la saisie : enregistrée, puis rechargement
  await page.waitForFunction(() => !window.pageBeforeUpdate && typeof appVersion === 'function' && appVersion() === 'v2', null, { timeout: 20_000 });
  await page.waitForSelector('nav [data-screen=palanquees].active');
  assert.equal(await page.inputValue(steps), '3 min à 3 m', 'saisie enregistrée avant le rechargement');
});

test('hors-ligne : un lien avec des paramètres (ajoutés par une messagerie) s\'ouvre aussi', { timeout: 60_000 }, async (t) => {
  const { base } = await startServer(t);
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  t.after(() => browser.close());
  const context = await browser.newContext();
  const page = await openControlled(context, base);
  await context.setOffline(true);
  await page.goto(base + '?fbclid=abc123');
  await page.waitForSelector('nav [data-screen=plongeurs].active');
});
