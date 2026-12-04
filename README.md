# Palanké

[![CI](https://github.com/jackoin73/palanke/actions/workflows/ci.yml/badge.svg)](https://github.com/jackoin73/palanke/actions/workflows/ci.yml)
[![Déploiement](https://github.com/jackoin73/palanke/actions/workflows/deploy.yml/badge.svg)](https://github.com/jackoin73/palanke/actions/workflows/deploy.yml)

Application web **hors-ligne** pour le **directeur de plongée** (FFESSM / Code du sport) : elle remplace la feuille papier.

👉 **Utiliser l'appli : https://jackoin73.github.io/palanke/** (sur tablette : « Ajouter à l'écran d'accueil »).

## Fonctionnalités

- **Plongeurs** : niveau, qualifications complémentaires, enseignant (Initiateur / MF1 / MF2), nitrox, formation en cours, date de naissance, CACI.
- **Sortie** : site, DP, moyens de secours, rôle de chaque participant (seuls les rôles possibles sont proposés).
- **Palanquées** : génération automatique, ajustement au toucher, contrôle réglementaire en direct, dérogation DP tracée, heures d'immersion / sortie en un geste, alerte de retard.
- **Fiche de sécurité** : A4 paysage, impression ou PDF.
- Données sur l'appareil uniquement (`localStorage`), sauvegarde / restauration en `.json`.

Règles appliquées et sources : [docs/REGLES.md](docs/REGLES.md).

> ⚠️ Outil d'aide à la décision : le DP reste seul responsable de l'organisation de la plongée.

## Structure

```
src/                  l'application (publiée telle quelle sur GitHub Pages)
  index.html
  css/app.css
  js/rules.js         référentiel et contrôles réglementaires (testés)
  js/planner.js       génération automatique des palanquées
  js/core.js          état, stockage, utilitaires
  js/app.js           écrans et interactions
  sw.js, manifest.json  PWA / hors-ligne
  examples/           jeu de données de test
tests/unit/           tests des règles (node:test, sans dépendance)
tests/e2e/            parcours complet dans Chromium (Playwright)
scripts/lint.mjs      vérifications (syntaxe, JSON, fichiers référencés)
docs/                 règles, choix
.github/workflows/    CI et déploiement Pages
```

## Développer

Prérequis : Node.js 20+ et Git.

```bash
git clone https://github.com/jackoin73/palanke.git
cd palanke
npm install                      # Playwright (tests e2e)
npx playwright install chromium  # une seule fois
npm start                        # http://localhost:8080
npm run check                    # lint + tests des règles
npm run test:e2e                 # parcours navigateur
```

Aucun build : on peut aussi ouvrir `src/index.html` directement.

Workflow Git, conventions : [CONTRIBUTING.md](CONTRIBUTING.md). Historique : [CHANGELOG.md](CHANGELOG.md).

## Licence

MIT. Police Atkinson Hyperlegible : SIL Open Font License (`src/fonts/`).
