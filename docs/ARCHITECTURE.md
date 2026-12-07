# Architecture du code

Palanké est une page web statique : HTML, CSS et JavaScript « vanilla », sans build ni dépendance.
Le dossier `src/` est publié tel quel ; l'appli doit aussi marcher ouverte directement (`file://`).

## Fichiers

Les scripts sont des scripts classiques (pas de modules ES, pour `file://`) chargés par `index.html`
dans cet ordre ; ils partagent la même portée globale, chacun peut utiliser ce que les précédents définissent.

| Fichier | Rôle |
|---|---|
| `js/version.js` | Numéro de version, renseigné au déploiement (affiché dans l'encart de la version de test). |
| `js/utils.js` | Outils génériques : échappement HTML, dates, identifiants, noms de fichiers, rangées de boutons de choix. |
| `js/pdf-fonts.js` | Largeur des caractères des polices standard du PDF (Helvetica), pour mesurer le texte. |
| `js/pdf.js` | Petit générateur de PDF sans dépendance : pages, texte, traits, rectangles. |
| `js/dialog.js` | Boîtes de dialogue de l'appli (confirmation, message). |
| `js/rules.js` | **Règles réglementaires** (Code du sport, FFESSM) : aptitudes, contrôles d'une palanquée et d'une sortie. Chaque règle cite son article ; voir [REGLES.md](REGLES.md). |
| `js/planner.js` | Génération automatique des palanquées et profondeur atteignable par une palanquée. |
| `js/data.js` | **Données lues** (stockage, sauvegarde, sortie reçue, exemple) : vérification, nettoyage, conversion des anciens formats. |
| `js/state.js` | Données enregistrées (`localStorage`), état de l'interface (écran, sélection…). |
| `js/views/divers.js` | Écran « Plongeurs » : liste, filtres et fiche d'édition. |
| `js/views/outing.js` | Écran « Sortie » : paramètres, DP, participants. |
| `js/views/groups.js` | Écran « Palanquées » : cartes, déplacement des plongeurs, contrôles affichés. |
| `js/views/sheet.js` | Écran « Fiche sécu » : fiche de sécurité en pages A4, et texte des cases (commun avec le PDF). |
| `js/views/settings.js` | Écran « Paramètres » (ouvert depuis le menu) : alerte de retard, affichage, valeurs d'une nouvelle sortie, club. |
| `js/views/sites.js` | Sites de plongée favoris : choix sur l'écran Sortie, liste dans les Paramètres. |
| `js/backup.js` | Fichiers : sauvegarde complète, restauration, données d'exemple, partage et import d'une sortie. |
| `js/menu.js` | Menu d'actions (bouton « Menu » de la navigation) : actions de l'écran affiché, puis actions générales ; actions « tout supprimer ». |
| `js/sheet-pdf.js` | Fiche de sécurité en PDF (bouton « Imprimer / PDF ») : même mise en page qu'à l'écran. |
| `js/drag-drop.js` | Glisser-déposer des plongeurs (souris et appui long au doigt). |
| `js/events.js` | Clics et saisies : écouteurs uniques sur le document. |
| `js/app.js` | Affichage de l'écran courant et démarrage. |
| `css/app.css` | Styles (sommaire en tête de fichier), dont l'impression de la fiche. |
| `sw.js` | Service worker : fonctionnement hors-ligne. |

## Fonctionnement

- **Affichage** : chaque écran a une fonction `render…Screen()` qui renvoie le HTML du contenu et de la
  barre d'actions. Après chaque modification, `render()` redessine tout l'écran courant.
- **Événements** : les éléments portent des attributs `data-*` (`data-action="generate"`, `data-level="N2"`,
  `data-outing-field="site"`…) et `events.js` retrouve l'action correspondante (table `CLICK_ACTIONS`).
- **Données** : objet `state` enregistré dans `localStorage` (clé `palq`, `palq-dev` pour la version de test).
  Toute donnée lue (stockage, fichier) passe par `cleanAppState` / `cleanSharedOuting` (`data.js`) : seules des
  valeurs du bon format sont gardées. L'affichage échappe en plus toute valeur insérée dans le HTML (voir « Construire le HTML » ci-dessous).
  Les paramètres du DP sont dans `state.reglages` (type `Settings`, `data.js`) ; `rules.js` les lit par `currentSettings()`.
  Les noms de champs enregistrés sont courts et en français (`niv`, `enc`, `pals`…) : ne pas les renommer,
  les sauvegardes existantes ne se reliraient plus. Leur description est dans les `@typedef` de `rules.js`.

## Construire le HTML

Les écrans sont du HTML fabriqué en JavaScript. Une donnée (nom de plongeur, site, remarque…) peut venir d'un
fichier reçu : si elle contenait `<img onerror=…>` et était insérée telle quelle, ce code s'exécuterait.
D'où le gabarit `html` de `utils.js`, qui **échappe d'office** chaque valeur insérée :

```js
html`<span class="name">${diver.nom}</span>`                               // nom échappé
html`<ul>${divers.map((diver) => html`<li>${diver.nom}</li>`)}</ul>`       // morceaux imbriqués gardés
html`<p>${isNew && html`<em>nouveau</em>`}</p>`                            // false, null, undefined : rien
```

- Un `html`…`` renvoie un objet `SafeHtml` : inséré dans un autre `html`…``, il n'est pas ré-échappé.
  Pour l'afficher : `setHtml(élément, html`…`)`, seul endroit qui touche `innerHTML`.
- Une chaîne ordinaire est toujours échappée, même si elle contient du HTML : en cas d'oubli, on voit des
  balises à l'écran au lieu d'exécuter du code (erreur visible, jamais dangereuse).
- `trustedHtml('…')` : seulement pour du HTML écrit en dur dans le code.
- Pièges : ne pas coller deux morceaux avec `+` (le résultat redevient une chaîne ordinaire, donc échappée
  plus loin) : tout écrire dans un seul `html`…``, ou passer un tableau. Et `false` ne donne rien : pour un
  attribut qui vaut `true`/`false`, écrire `aria-expanded="${String(isOpen)}"`.
- Le lint (`npm run check`) refuse les chaînes HTML ordinaires (`'<b>'`, `` `<div>` `` sans `html` devant),
  `escapeHtml` hors de `utils.js`, et `innerHTML` / `insertAdjacentHTML` ailleurs que dans `setHtml`.

## Conventions

- Noms explicites en anglais pour le code, commentaires et interface en français.
- Une JSDoc sur chaque fonction non évidente ; les règles citent leur article.
- Un fichier par responsabilité ; ajouter un fichier servi ? l'ajouter à `index.html` et à `FILES` dans `sw.js`
  (le lint vérifie les deux).

## Vérification des types (JSDoc)

Les types décrits dans la JSDoc (`@param`, `@returns`, `@type`, `@typedef`) sont vérifiés par TypeScript
(`npm run typecheck`, compris dans `npm run check` et la CI). TypeScript n'est qu'un outil de développement :
rien n'est compilé, `src/` reste publié tel quel.

- Un fichier n'est vérifié que s'il commence par `// @ts-check` : on l'ajoute fichier par fichier, en corrigeant
  ses erreurs dans la même PR. Les fichiers pas encore vérifiés servent quand même à connaître les types.
- Tous les fichiers de `src/js` sont vérifiés ; un nouveau fichier commence aussi par `// @ts-check`
  (le lint le vérifie).
- Données lues d'un fichier ou d'une ancienne version (`data.js`) : typées `*` tant qu'elles ne sont pas
  nettoyées, puis avec leur type (`Diver`, `Group`…) une fois vérifiées.
- Quand TypeScript ne peut pas deviner le type d'un élément de la page, on le précise par une conversion
  JSDoc : `/** @type {HTMLElement} */ (element)`.
- Dans VS Code, les erreurs s'affichent directement dans l'éditeur.

## Tests

- `tests/unit/` : règles (`rules.test.mjs`), génération (`planner.test.mjs`), conversion des anciennes données (`migrate.test.mjs`), vérification des données lues (`data.test.mjs`), gabarit `html` (`html.test.mjs`), partage d'une sortie (`backup.test.mjs`), générateur de PDF (`pdf.test.mjs`).
- `tests/e2e/` : parcours dans Chromium (Playwright) sur ordinateur, smartphone et tactile.
