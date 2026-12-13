# Palanké — notes pour Claude Code

App web PWA hors-ligne pour directeur de plongée (FFESSM). Projet personnel, un seul développeur.
Vanilla JS, **aucun build, aucune dépendance runtime** : garder ça.

## Code
- `src/` est publié tel quel sur GitHub Pages (workflow `deploy.yml`). Scripts classiques (pas de modules) chargés dans l'ordre utils → rules → planner → state → views/* → drag-drop → events → app ; doit aussi marcher en `file://`. Rôle de chaque fichier : `docs/ARCHITECTURE.md`.
- **Code lisible par un humain** : noms explicites (code en anglais, commentaires en français), JSDoc sur les fonctions, un fichier par responsabilité, pas de code compacté. Les noms de champs enregistrés (`niv`, `pals`…) ne changent pas (compatibilité des sauvegardes).
- **HTML** : toujours avec le gabarit html`…` (`utils.js`), qui échappe les valeurs ; jamais de chaîne HTML concaténée avec des données (voir « Construire le HTML » dans `docs/ARCHITECTURE.md`).
- Règles réglementaires : uniquement dans `src/js/rules.js`, chaque règle commentée avec son article/annexe, documentée dans `docs/REGLES.md`, testée dans `tests/unit/rules.test.mjs`.
- Interface en français. Doit marcher sur **tout navigateur : ordinateur, tablette, smartphone** (responsive, cibles tactiles larges, lisible au soleil, pas de menus déroulants).
- Ajouter un fichier servi ? L'ajouter à `index.html` et à `FILES` dans `src/sw.js` (le lint vérifie).

## Branches et environnements
- `main` = **production** → https://jackoin73.github.io/palanke/ . On n'y touche que lors d'une release demandée par l'utilisateur.
- `dev` = **intégration** → https://jackoin73.github.io/palanke/dev/ (bandeau « VERSION DE TEST » avec son numéro, données locales séparées : clé `palq-dev`).
- Numéros : la prod affiche la version de `package.json` ; dev affiche `X.Y.Z+dev.N` (dernière étiquette `vX.Y.Z` + N commits de dev depuis), calculé au déploiement par `scripts/version.mjs` dans `js/version.js`. Rien à faire à la main : il suffit d'étiqueter chaque release (`gh release create`).
- Les deux sont protégées par des rulesets (PR obligatoire + check « Lint et tests »). Ne jamais modifier rulesets ni réglages de sécurité : c'est à l'utilisateur.

## Issues et taille des PR
Pourquoi ces règles : `docs/WORKFLOW.md`.
- **Toute idée, bug ou règle à vérifier devient une issue** (modèles dans `.github/ISSUE_TEMPLATE/` : idée, bug, règle). Une idée évoquée en conversation et non traitée tout de suite : proposer d'ouvrir l'issue. Avant de proposer une idée, chercher dans les issues **fermées** : une idée refusée y est (*not planned* / `wontfix`) avec la raison ; ne pas la reproposer.
- Idée refusée par l'utilisateur : fermer l'issue en *not planned* avec la raison en commentaire.
- **Une PR = une issue = un seul changement.** Viser **moins de 300 lignes modifiées hors tests** ; au-delà, découper en PR successives qui laissent chacune `dev` fonctionnel (préparation sans effet visible, puis fonctionnalité, puis finitions). Ne pas glisser de changement sans rapport dans une PR : ouvrir une issue à la place.
- Issue trop grosse : issue parent avec une liste de cases (`- [ ] #13`) vers des issues plus petites.

## Workflow quotidien
1. Partir d'une issue (la créer au besoin). `git switch dev && git pull`, puis branche `feat/…`, `fix/…`, `regles/…`, `docs/…`, `chore/…` (avec le numéro de l'issue : `feat/12-import-csv`).
2. **Un commit par changement logique**, message court en français à l'impératif. **Aucune ligne Co-Authored-By** ni mention « Generated with Claude Code » (commits et PR).
3. Avant chaque commit : `npm run check` ; si l'interface change : `npm run test:e2e`.
   - **Tests à jour et toujours verts** : chaque règle ou fonctionnalité ajoutée ou modifiée a son test (unitaire dans `tests/unit/`, parcours dans `tests/e2e/`).
   - **Ne jamais modifier ni supprimer une assertion existante pour faire passer un changement.** Seule exception : une nouvelle fonctionnalité l'impose, et l'utilisateur l'a explicitement validé ; le signaler alors dans la PR.
4. Ajouter une ligne dans `CHANGELOG.md` sous « Non publié » si le changement est visible.
5. Pousser, `gh pr create --base dev` en remplissant le modèle `.github/pull_request_template.md` (« Issue #N », ce qui change, pour tester, vérifications). CI verte → `gh pr merge --squash --delete-branch`.
6. **Fermer l'issue** (`gh issue close N --comment "Fait dans #PR"`) : « Closes #N » ne ferme rien automatiquement, nos PR visent `dev` et non la branche par défaut.
7. Dire à l'utilisateur de tester sur /palanke/dev/.

## Release (uniquement quand l'utilisateur le demande)
1. Sur une branche `release/vX.Y.Z` depuis `dev` : version dans `package.json`, section « Non publié » du CHANGELOG renommée `[X.Y.Z] – date`. PR vers `dev`, fusion.
2. `gh pr create --base main --head dev --title "Release vX.Y.Z"` ; CI verte → `gh pr merge --merge` (**merge commit**, pas squash, pour que main et dev gardent le même historique).
3. `gh release create vX.Y.Z --target main --title vX.Y.Z --notes "<section du CHANGELOG>"`.
4. `gh workflow run deploy.yml --ref main` (le numéro de dev repart de la nouvelle étiquette), puis vérifier que les déploiements sont verts et que la prod sert la nouvelle version (`curl …/palanke/js/version.js`).
- Correctif urgent en prod : branche `hotfix/…` depuis `main`, PR vers `main`, puis PR `main` → `dev`.

## Commandes
`npm start` (http://localhost:8080) · `npm run check` · `npm run test:e2e`
