# Changelog

## Non publié

### Corrections
- « Compléter » ne modifie plus une palanquée à l'eau ou déjà ressortie ; « Regénérer » prévient que les heures notées seront effacées.
- Le retard d'une palanquée est une alerte à part (tampon « EN RETARD ») : il n'est plus inscrit sur la fiche de sécurité comme une dérogation du DP, et reste compté dans les points bloquants même si la palanquée est en dérogation.
- Une dérogation ne vaut que pour les erreurs affichées quand le DP l'accorde : si une autre erreur apparaît ou si la profondeur prévue change, elle est à confirmer.
- Une palanquée sans profondeur prévue porte le tampon « À COMPLÉTER » au lieu de « CONFORME ».

### Retiré
- **Nitrox** : l'appli ne gère plus que la plongée à l'air. Plus de choix nitrox (PN / PN-C) ni de « formation nitrox » sur la fiche d'un plongeur, plus de champ « O₂ % » sur les palanquées, plus de réglages PpO₂ maximale et affichage du nitrox dans les Paramètres, plus de contrôles nitrox. Les informations nitrox des anciennes sauvegardes sont ignorées.

## [1.1.0] – 2026-12-05

### Nouveautés
- **Fiche de sécurité en vrai PDF**, dessiné par l'appli (« Imprimer / PDF ») : toujours au bon format A4 (paysage ou portrait), sans l'adresse de la page ni les informations ajoutées par l'impression du navigateur, identique sur ordinateur et téléphone (menu de partage sur téléphone : imprimer, enregistrer, envoyer). Sur téléphone, la fiche paysage ne sort plus de la page. L'impression par le navigateur reste dans le menu.
- **Fiche de sécurité vierge** (menu de l'écran Fiche sécu) : PDF au format choisi, avec le nom du club, à remplir à la main (2 pages : 9 palanquées en paysage, 14 en portrait), même sans sortie.
- **Sites favoris** : en tête de l'écran Sortie, un bouton par site favori remplit le site, sa profondeur max (reportée sur les palanquées) et le bateau en un geste ; « ☆ Ajouter aux favoris » pour le site de la sortie ; liste et « Retirer » dans les Paramètres.
- **Menu** sur tous les écrans (bouton « Menu » de la navigation) : actions de l'écran (dont **tout supprimer** : plongeurs, sorties, palanquées ; remettre tout le monde « À placer ») et actions générales : paramètres, sauvegarder, restaurer, **effacer toutes les données**.
- **Paramètres** : **PpO₂ maximale** au nitrox (1,2 à 1,6 bar, profondeur max contrôlée en conséquence), délai de l'**alerte de retard** (ou alerte désactivée), affichage de l'**âge** (mineurs, tous, jamais), du **nitrox** et des **formations en cours**, profondeur et durée d'une nouvelle sortie, club et format de la fiche. Le club passe de l'écran Sortie aux Paramètres.
- Palanquées : **remarque du DP** sur une palanquée (« ✎ Remarque »), écrite sur la fiche de sécurité sous le numéro de la palanquée, comme une annotation au stylo ; elle n'a aucun effet sur les contrôles ni sur la génération, et n'est pas reprise pour la plongée suivante.

### Ergonomie
- Sortie : bouton **« Toutes »** pour retrouver n'importe quelle sortie (seules les 8 plus récentes étaient accessibles, les anciennes fiches de sécurité ne l'étaient plus).
- Sortie sur téléphone : résumé de la sortie (date, site, profondeur, durée, DP) avec « Modifier » à la place des champs, pour voir tout de suite les participants.
- Participants : filtre **Tous / Présents / Absents**, boutons **« Tous présents »** et **« Tous absents »**.
- Palanquées : grands boutons **« ⏱ Mise à l'eau »** puis **« ⏱ Sortie de l'eau »** (l'heure reste modifiable ; l'heure n'est plus coupée sur téléphone). Sur téléphone, fiches plus courtes : paramètres prévus résumés (« Prévu : 40 m · 45 min · air ») avec « Modifier », paramètres réalisés affichés une fois la palanquée à l'eau. « À placer » indique quand tout le monde est placé.
- Fiche d'un plongeur : plein écran sur téléphone, boutons **Annuler / Enregistrer** toujours visibles en bas ; elle ne remonte plus en haut à chaque choix ; **Échap** la ferme (clavier) ; nouveau plongeur : curseur directement dans « Prénom ».
- Recherche d'un plongeur sans tenir compte des accents ni des majuscules, prénom et nom dans n'importe quel ordre.
- Étiquettes des plongeurs sans séparateur « · » en trop.

### Corrections
- Paramètres : une profondeur ou une durée saisie avec une virgule (« 25,5 ») n'est plus perdue.
- « Données d'exemple » (fichier des plongeurs vide) : les sorties restantes ne sont remplacées qu'après confirmation, et les paramètres et sites favoris sont gardés.
- Écran sans actions : la barre d'actions vide n'est plus affichée.
- **Sécurité** : une sauvegarde ou une sortie reçue d'un autre appareil est vérifiée avant d'être utilisée ; un fichier piégé ne peut plus exécuter de code dans l'appli ni la bloquer (valeurs invalides écartées, références à des plongeurs inconnus retirées).
- Sécurité : politique de sécurité du contenu (seuls les scripts de l'appli peuvent s'exécuter, rien n'est chargé depuis un autre site).
- Données enregistrées illisibles ou enregistrement impossible (mémoire pleine, navigation privée) : l'appli démarre quand même et prévient, au lieu de rester bloquée ou de perdre les modifications sans rien dire ; une copie des données illisibles est gardée.
- Palanké ouvert dans deux onglets : les modifications faites dans l'un apparaissent dans l'autre, qui ne les écrase plus.
- **Hors-ligne** : ouvrir la version de test n'efface plus le cache hors-ligne de la production ; l'appli s'ouvre **instantanément depuis son cache**, même avec un réseau très faible (en mer) ; une nouvelle version s'installe en arrière-plan et l'appli se recharge d'elle-même, sur le même écran, jamais pendant une saisie ou un glisser-déposer ; une page d'erreur du serveur ne remplace plus un fichier gardé pour le hors-ligne ; un lien avec des paramètres (« ?… » ajouté par une messagerie) s'ouvre aussi hors-ligne.
- Âge des plongeurs juste aux Antilles et en Polynésie : il était compté un an de moins le jour de l'anniversaire (âge minimal en autonomie refusé à tort).
- **Alerte de retard** : « Sortie prévue dépassée » apparaît d'elle-même sur l'écran Palanquées (mise à jour toutes les 30 s), sans avoir à toucher l'écran ; au clavier, le focus reste où il était.
- Sortie : la date ne peut plus être effacée par erreur (les CACI expirés n'étaient alors plus signalés) ; profondeurs, durées et numéro de plongée négatifs refusés, O₂ sous 21 % ramené à l'air ; onglets dans l'ordre même au-delà de la 9e plongée.
- Nombre trop grand (faute de frappe, ex. 255 m pour 25 m) : refusé avec un message, la valeur précédente est gardée ; une profondeur prévue n'est plus effacée sans rien dire (ses contrôles disparaissaient). Une valeur acceptée à la saisie ne change plus au rechargement.
- Fiche de sécurité : une palanquée de plus de 6 lignes (dérogation) passe à la page suivante au lieu d'être coupée à l'impression.

## [1.0.0] – 2026-12-04

### Palanquées
- Génération automatique de palanquées **conformes et logiques** : formations servies par l'enseignant le moins qualifié qui suffit (et regroupées sous un même moniteur s'il en manque), jamais moins profondes que ce que l'élève fait déjà ; baptêmes confiés d'abord aux enseignants ; guides choisis selon la profondeur à laquelle ils peuvent guider ; s'il manque des guides, les plongeurs qui ont une aptitude PA plongent en autonomie, moins profond. Un plongeur sans place légale (CACI expiré, encadrant manquant) reste « À placer ».
- Bouton **« Compléter »** : place les plongeurs restants dans une palanquée existante qui a de la place (ou comme encadrant s'il lui en manque), sinon dans de nouvelles palanquées, sans défaire celles faites à la main.
- **Glisser-déposer** des plongeurs (souris, ou appui long sur écran tactile) ; déposer sur « Guide / Moniteur » pour désigner l'encadrant.
- Contrôles : une palanquée sans encadrant n'est autonome que si tous ses plongeurs ont une aptitude PA ; avec un débutant, un enseignant est requis ; autonomie à 2 plongeurs minimum. Messages sans citation d'articles.

### Sortie
- Deux types de plongée : **Exploration** ou **Formation** (ouverte à tous) ; la nature de chaque palanquée se déduit de sa composition.
- Profondeur max du site et durée de référence, reportées sur les palanquées (plafonnées par leurs prérogatives).
- Directeur de plongée choisi parmi les présents ; il plonge ou reste en surface.
- **Partager** une sortie et ses palanquées par fichier (menu de partage sur téléphone) et l'**importer** sur un autre appareil, en reconnaissant les plongeurs déjà connus.
- Ligne « Moyens de secours » retirée.
- Téléphone : choix d'activité pleine largeur et immobile, barre d'actions sur une ligne (+ / − / Partager / Générer).

### Fiche de sécurité
- Pages A4 de taille fixe, en **paysage** (4 palanquées en page 1, puis 5) ou en **portrait** (7 par page) ; 6 lignes par palanquée et palanquées vierges pour compléter : imprimable avant la plongée et à remplir à la main.
- Ligne de l'encadrant mise en évidence (grisée, en gras, fonction à côté du nom) ; colonnes Gaz et Fonction retirées ; case de signature du DP plus large.
- Impression correcte sur téléphone même quand il impose le portrait.

### Plongeurs
- MF1 et MF2 sont des niveaux à part entière ; nitrox confirmé (et sa formation) à partir du N2.

### Général
- Boîtes de dialogue de l'appli à la place des fenêtres du navigateur.
- Nouveau logo (pavillon Alpha), favicon et icônes d'appli.
- Version de test sur /palanke/dev/, séparée de la production, avec son numéro dans l'encart « VERSION DE TEST ».
- Code entièrement réécrit pour être lisible (un fichier par écran, documentation) ; tests automatiques des règles et des parcours sur ordinateur, téléphone et tactile.

## [0.2.0] – 2026-12-04
- Règles alignées sur le Code du sport consolidé (arrêté du 17 octobre 2025) : E4 obligatoire en exploration 0-60 m, niveaux E1–E4, âge minimal en autonomie, plongeur supplémentaire GP, nitrox PN / PN-C, qualification du DP.
- Formation N4 : E3 jusqu'à 40 m, E4 au-delà.
- Nouveau style (navigation latérale, police Atkinson Hyperlegible), plus de menus déroulants, choix contraints par niveau.
- Projet structuré (`src/`, tests, CI, déploiement GitHub Pages).

## [0.1.0] – 2026-12-04
- Première version : plongeurs, sorties, palanquées automatiques, fiche de sécurité.
