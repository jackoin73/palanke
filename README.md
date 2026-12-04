# Palanké

[![CI](https://github.com/jackoin73/palanke/actions/workflows/ci.yml/badge.svg)](https://github.com/jackoin73/palanke/actions/workflows/ci.yml)
[![Déploiement](https://github.com/jackoin73/palanke/actions/workflows/deploy.yml/badge.svg)](https://github.com/jackoin73/palanke/actions/workflows/deploy.yml)

Application web pour le **directeur de plongée** (FFESSM / Code du sport) : elle remplace la feuille de palanquées papier.

👉 **https://jackoin73.github.io/palanke/**

Fonctionne dans n'importe quel navigateur récent — ordinateur, tablette ou smartphone — et **sans réseau** une fois ouverte une première fois.
Pour l'avoir comme une appli : menu du navigateur → « Installer l'application » / « Ajouter à l'écran d'accueil ».

## Ce qu'elle fait

- **Plongeurs** : niveau, qualifications complémentaires, enseignant (Initiateur / MF1 / MF2), nitrox, formation en cours, date de naissance, CACI.
- **Sortie** : site, directeur de plongée, partage de la sortie et de ses palanquées par fichier, rôle de chaque participant (seuls les rôles possibles sont proposés).
- **Palanquées** : proposition automatique de palanquées conformes, « Compléter » pour placer les plongeurs restants autour de palanquées faites à la main, ajustement en touchant / cliquant, contrôle réglementaire en direct, dérogation DP tracée, heures d'immersion et de sortie en un geste, alerte de retard.
- **Fiche de sécurité** : A4 paysage ou portrait (plus de palanquées par page), à imprimer ou enregistrer en PDF, avant la plongée si besoin pour la compléter à la main.

Les règles appliquées et leurs sources sont détaillées dans [docs/REGLES.md](docs/REGLES.md).

## Vos données

Tout reste sur l'appareil, rien n'est envoyé sur internet. Pensez à **Sauvegarder** régulièrement (onglet Plongeurs) : le fichier `.json` obtenu permet de restaurer vos données ou de les passer d'un appareil à l'autre.
Un jeu de test est disponible : [plongeurs-exemple.json](src/examples/plongeurs-exemple.json) (onglet Plongeurs → Restaurer).

> ⚠️ Palanké est une aide à la décision : le directeur de plongée reste seul responsable de l'organisation de la plongée.

## Licence

MIT. Police Atkinson Hyperlegible : SIL Open Font License.
