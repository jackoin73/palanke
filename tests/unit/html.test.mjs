// Gabarit html`…` (js/utils.js) : les valeurs insérées sont échappées d'office.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

/** Charge utils.js dans un contexte isolé et renvoie ses fonctions HTML. */
function loadUtils() {
  const context = vm.createContext({});
  vm.runInContext(readFileSync(new URL('../../src/js/utils.js', import.meta.url), 'utf8'), context);
  return vm.runInContext('({ html, trustedHtml, escapeHtml, segmentedButtons, setHtml })', context);
}
const { html, trustedHtml, escapeHtml, segmentedButtons, setHtml } = loadUtils();

/** Code injecté typique d'un fichier piégé. */
const trap = `"><img src=x onerror="alert('pirate')">`;
const escapedTrap = '&quot;&gt;&lt;img src=x onerror=&quot;alert(&#39;pirate&#39;)&quot;&gt;';

test('escapeHtml échappe & < > " et \'', () => {
  assert.equal(escapeHtml(trap), escapedTrap);
  assert.equal(escapeHtml('Tom & Jerry'), 'Tom &amp; Jerry');
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
  assert.equal(escapeHtml(0), '0');
});

test('html`…` échappe les valeurs insérées, dans le texte comme dans les attributs', () => {
  assert.equal(String(html`<b>${trap}</b>`), `<b>${escapedTrap}</b>`);
  assert.equal(String(html`<b title="${trap}">x</b>`), `<b title="${escapedTrap}">x</b>`);
  assert.equal(String(html`<i title='${trap}'></i>`), `<i title='${escapedTrap}'></i>`);
});

test('html`…` garde tel quel le texte du gabarit lui-même', () => {
  assert.equal(String(html`<div class="a">Bonjour & bienvenue</div>`), '<div class="a">Bonjour & bienvenue</div>');
});

test('html`…` : nombres affichés, null, undefined et false ne donnent rien', () => {
  assert.equal(String(html`<b>${0}</b><b>${12.5}</b>`), '<b>0</b><b>12.5</b>');
  assert.equal(String(html`<b>${null}${undefined}${false}</b>`), '<b></b>');
  const isNew = false;
  assert.equal(String(html`<p>${isNew && html`<em>nouveau</em>`}</p>`), '<p></p>');
});

test('html`…` imbriqués : le morceau intérieur n\'est pas échappé deux fois', () => {
  const inner = html`<em>${'a<b'}</em>`;
  assert.equal(String(html`<p>${inner}</p>`), '<p><em>a&lt;b</em></p>');
});

test('html`…` : un tableau est mis bout à bout, chaque élément échappé ou gardé', () => {
  const names = ['Léa', trap];
  assert.equal(String(html`<ul>${names.map((name) => html`<li>${name}</li>`)}</ul>`), `<ul><li>Léa</li><li>${escapedTrap}</li></ul>`);
  assert.equal(String(html`${['<a>', html`<b>`]}`), '&lt;a&gt;<b>');
});

test('html`…` : un texte HTML ordinaire (pas html`…`) est échappé, jamais exécuté', () => {
  const plainString = '<b>gras</b>';
  assert.equal(String(html`<p>${plainString}</p>`), '<p>&lt;b&gt;gras&lt;/b&gt;</p>');
});

test('trustedHtml : HTML écrit en dur gardé tel quel', () => {
  assert.equal(String(html`<p>${trustedHtml('<br>')}</p>`), '<p><br></p>');
});

test('html`…` se convertit en texte tout seul (innerHTML, concaténation)', () => {
  assert.equal(`${html`<b>${'<'}</b>`}`, '<b>&lt;</b>');
  assert.equal('' + html`<i></i>`, '<i></i>');
});

test('segmentedButtons : libellés, clés et attributs ajoutés échappés ; bouton actif et grisé', () => {
  const result = String(segmentedButtons({ a: 'Léa', [trap]: trap }, 'a', 'data-choice', (key) => key !== 'a', { 'data-diver-id': trap }));
  assert.equal(
    result,
    '<div class="segmented">' +
      `<button type="button" data-diver-id="${escapedTrap}" data-choice="a" class="active">Léa</button>` +
      `<button type="button" data-diver-id="${escapedTrap}" data-choice="${escapedTrap}" class="" disabled>${escapedTrap}</button>` +
      '</div>',
  );
});

test('segmentedButtons : aucune clé sélectionnée vaut la clé vide', () => {
  assert.match(String(segmentedButtons({ '': 'Tous', x: 'X' }, null, 'data-filter')), /data-filter="" class="active">Tous/);
});

test('setHtml : met le HTML de html`…` dans l\'élément ; un texte ordinaire est échappé ; null vide l\'élément', () => {
  const element = { innerHTML: 'ancien' };
  setHtml(element, html`<b>${'<i>'}</b>`);
  assert.equal(element.innerHTML, '<b>&lt;i&gt;</b>');
  setHtml(element, '<img onerror=x>');
  assert.equal(element.innerHTML, '&lt;img onerror=x&gt;');
  setHtml(element, null);
  assert.equal(element.innerHTML, '');
});
