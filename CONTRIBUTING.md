# Contribuer

## Branches

- `main` : version en production, publiée automatiquement sur GitHub Pages à chaque push. On n'y pousse pas directement.
- Une branche par sujet, créée depuis `main` :
  - `feat/…` nouvelle fonctionnalité · `fix/…` correction · `regles/…` règle de plongée · `docs/…` documentation
- Ouvrir une **pull request** vers `main` : la CI (lint, tests des règles, test navigateur) doit être verte avant de fusionner (« Squash and merge »).

## Commits

Messages courts en français, à l'impératif : `Ajoute l'export CSV des plongeurs`, `Corrige l'âge minimal en PA-40`.

## Règles de plongée

Toute modification de `src/js/rules.js` :
1. cite l'article ou l'annexe en commentaire ;
2. ajoute ou met à jour un test dans `tests/unit/rules.test.mjs` ;
3. met à jour `docs/REGLES.md`.

## Version et déploiement

- Mettre à jour `CHANGELOG.md` et `version` dans `package.json`, puis créer un tag `vX.Y.Z` sur `main`.
- Le cache hors-ligne (`src/sw.js`) est renouvelé automatiquement à chaque déploiement.
