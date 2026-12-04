# Palanké — notes pour Claude Code

App web PWA hors-ligne pour directeur de plongée (FFESSM). Projet personnel, un seul développeur.
Vanilla JS, **aucun build, aucune dépendance runtime** : garder ça.

## Code
- `src/` est publié tel quel sur GitHub Pages (workflow `deploy.yml`). Scripts classiques chargés dans l'ordre rules → planner → core → app ; doit aussi marcher en `file://`.
- Règles réglementaires : uniquement dans `src/js/rules.js`, chaque règle commentée avec son article/annexe, documentée dans `docs/REGLES.md`, testée dans `tests/unit/rules.test.mjs`.
- Interface en français. Doit marcher sur **tout navigateur : ordinateur, tablette, smartphone** (responsive, cibles tactiles larges, lisible au soleil, pas de menus déroulants).
- Ajouter un fichier servi ? L'ajouter à `FILES` dans `src/sw.js` (le lint vérifie).

## Workflow Git (main est protégée par une ruleset : PR + check « Lint et tests »)
- Une branche par sujet depuis `main` à jour : `feat/…`, `fix/…`, `regles/…`, `docs/…`, `chore/…`.
- **Un commit par changement logique**, message court en français à l'impératif, terminé par la ligne Co-Authored-By.
- Avant chaque commit : `npm run check` ; si l'interface change : `npm run test:e2e`.
- Pousser, ouvrir la PR vers `main`, attendre la CI verte puis fusionner soi-même (`gh pr merge --squash --delete-branch`). Ne jamais pousser directement sur `main`.
- Ne jamais modifier les rulesets ni les réglages de sécurité du dépôt : c'est à l'utilisateur.
- Mettre à jour `CHANGELOG.md` dans la PR quand le changement est visible pour l'utilisateur.

## Commandes
`npm start` (http://localhost:8080) · `npm run check` · `npm run test:e2e`
