// Ouvre l'appli dans Chromium avec les données d'exemple importées.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

export const url = new URL('../../src/index.html', import.meta.url).href;
export const demo = fileURLToPath(new URL('../../src/examples/plongeurs-exemple.json', import.meta.url));

export async function open(t, ctxOpts = { viewport: { width: 1280, height: 900 } }) {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  t.after(() => browser.close());
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  await page.goto(url);
  await page.setInputFiles('#import-file', demo);
  await page.click('.dialog [data-dialog=confirm]'); // « Remplacer toutes les données ? »
  await page.waitForSelector('[data-action=generate]');
  // capture d'écran dans test-results/ (publiée par la CI en cas d'échec)
  const shot = name => page.screenshot({ path: `test-results/${name}.png`, fullPage: false }).catch(() => {});
  return { page, ctx, errors, shot };
}
