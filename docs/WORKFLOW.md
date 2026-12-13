# Organisation du travail : issues et petites PR

Comment le projet est mené, et pourquoi. Les règles courtes sont dans `CLAUDE.md` ; ce fichier explique les choix.

## 1. Toute idée devient une issue

Une idée, un bug, une règle à vérifier : on ouvre une issue (onglet *Issues* → *New issue*), même en une ligne.
Trois modèles guident la saisie : **Idée ou amélioration**, **Bug**, **Règle réglementaire**. Une issue vierge reste possible.

**Pourquoi.** Une idée notée dans une conversation ou dans sa tête se perd. Les issues forment le **backlog** : la liste de
ce qui reste à faire, qu'on trie et qu'on choisit au calme. Elles gardent aussi la **mémoire des décisions** : une idée
refusée est fermée avec *Close as not planned* et une phrase qui dit pourquoi. Six mois plus tard, une recherche
dans les issues fermées répond à « on en avait parlé ? » sans refaire le débat.

Étiquettes : `enhancement` (idée), `bug`, `règles` (réglementaire), `documentation`, `wontfix` (refus explicite).

## 2. Une PR = une issue = un seul changement

Chaque PR répond à une issue (« Issue #12 » dans sa description) et ne fait **qu'une chose**.
Repère : **moins de 300 lignes modifiées hors tests**. Au-delà, on découpe.

**Pourquoi.** Une PR de 800 lignes ne se relit pas vraiment : on la survole et on fusionne. Une petite PR se relit en
cinq minutes, se teste sur `/palanke/dev/` d'un geste, et si elle casse quelque chose, on sait tout de suite laquelle
et on l'annule sans perdre le reste. Le `CHANGELOG` et l'historique Git deviennent lisibles d'eux-mêmes.

**Comment découper.** Chaque morceau doit laisser `dev` fonctionnel (il est déployé) :
1. d'abord la préparation sans effet visible (déplacer ou renommer du code, ajouter une fonction et ses tests) ;
2. puis la fonctionnalité elle-même, en étapes visibles mais complètes (ex. : l'import CSV lit le fichier, puis
   une seconde PR ajoute l'écran de correspondance des colonnes) ;
3. enfin les finitions (ergonomie, textes, documentation).

Une issue trop grosse pour une PR se découpe aussi : une issue « parent » avec une liste de cases (`- [ ] #13`) vers
des issues plus petites.

## 3. Le cycle

1. Choisir une issue ouverte (ou en créer une).
2. Branche depuis `dev` : `feat/12-import-csv`, `fix/…`, `regles/…`, `docs/…`, `chore/…` (le numéro de l'issue aide à s'y retrouver).
3. Commits courts, un par changement logique.
4. PR vers `dev` : le modèle de description s'affiche tout seul (pourquoi, ce qui change, comment tester, vérifications).
5. CI verte → fusion (*squash*) → tester sur `/palanke/dev/`.
6. **Fermer l'issue** à la main avec un commentaire « Fait dans #NN ». GitHub ne ferme une issue automatiquement
   (« Closes #12 ») que lorsque la PR arrive sur la branche par défaut (`main`) ; nos PR vont sur `dev`.

## 4. Les releases

Une release regroupe plusieurs petites PR déjà testées sur `dev`. La section « Non publié » du `CHANGELOG` en donne la
liste ; les issues fermées depuis la dernière étiquette aussi. Procédure : voir `CLAUDE.md`.
