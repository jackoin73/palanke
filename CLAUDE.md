# Palanké — notes pour Claude Code

App web PWA hors-ligne pour directeur de plongée (FFESSM). Vanilla JS, **aucun build, aucune dépendance runtime** : garder ça.

- Code : `src/` (scripts classiques chargés dans l'ordre rules → planner → core → app ; doit marcher en `file://`).
- Règles réglementaires : uniquement dans `src/js/rules.js`, sourcées dans `docs/REGLES.md`, testées dans `tests/unit/rules.test.mjs`.
- Toute l'interface est en français ; cible principale : tablette au soleil (gros boutons, pas de menus déroulants).
- Avant de proposer un commit : `npm run check` (et `npm run test:e2e` si l'interface change).
- Ajouter un fichier servi ? L'ajouter aussi à la liste `FILES` de `src/sw.js` (le lint vérifie).
- Workflow : branche `feat/…` / `fix/…` / `regles/…` → PR vers `main` (voir CONTRIBUTING.md).
