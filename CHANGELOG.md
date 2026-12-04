# Changelog

## [Non publié]
- Version de test : son numéro (ex. « 1.0.0+dev.3 » : dernière version publiée + changements depuis) est affiché dans l'encart « VERSION DE TEST ».
- Génération plus logique : formations regroupées sous un même moniteur plutôt que confiées à un enseignant qui ne peut pas descendre assez, baptêmes confiés d'abord aux enseignants, guides choisis selon la profondeur à laquelle ils peuvent guider, élèves sans formation renseignée groupés par niveau.
- Palanquées : « Compléter » replace aussi un plongeur retiré dans une palanquée existante qui a de la place (ou comme encadrant s'il lui en manque), au lieu de le laisser « À placer ».
- Fiche de sécurité : colonnes « Gaz » et « Fonction » retirées ; la ligne de l'encadrant est grisée, en gras, avec sa fonction à côté du nom.
- Fiche de sécurité : format au choix, paysage ou portrait (7 palanquées par page en portrait, colonnes « Immersion / sortie » et « Réalisé » regroupées).
- Fiche de sécurité : impression correcte en portrait (téléphone) : chaque page est tournée d'un quart de tour au lieu de dépasser à droite.
- Sortie (téléphone) : barre d'actions sur une seule ligne (« Générer → »).
- Sortie (téléphone) : choix d'activité des participants pleine largeur et immobile quand on le change ; « Plongée suivante » et « Supprimer » remplacés par des boutons « + » et « − » pour une barre d'actions moins haute.
- Contrôles : une palanquée sans encadrant avec un débutant ou un plongeur sans aptitude PA n'est plus présentée comme autonome ; elle est non conforme (enseignant ou guide requis), même sans profondeur renseignée.
- Messages de non-conformité sans citation d'articles.
- Sortie : « Partager » exporte la sortie et ses palanquées dans un fichier (menu de partage sur téléphone) ; « Importer » l'ajoute sur un autre appareil, en reconnaissant les plongeurs déjà connus.
- Génération automatique : uniquement des palanquées conformes (un plongeur sans place légale — CACI expiré, encadrant ou enseignant manquant — reste « À placer ») ; s'il manque des guides, les plongeurs qui ont une aptitude PA plongent en autonomie, moins profond.
- Palanquées : bouton « Compléter » qui place les plongeurs restants dans de nouvelles palanquées, sans modifier celles faites à la main.
- Fiche de sécurité : barre d'actions réduite au bouton « Imprimer / PDF ».
- Confirmations et messages dans des boîtes de dialogue de l'appli (plus lisibles, avec le nom de ce qui est supprimé) à la place des fenêtres du navigateur.
- Fiche de sécurité : case de signature du DP plus large et éloignée du bord de la page.
- Sortie et fiche de sécurité : ligne « Moyens de secours » retirée.
- Fiche de sécurité en pages A4 paysage fixes : 4 palanquées sur la 1re page (avec l'en-tête), 5 sur les suivantes, 6 lignes chacune, palanquées vierges pour compléter ; imprimable avant la plongée pour noter les paramètres réalisés à la main.
- Sortie : profondeur max du site et durée de référence, reportées sur toutes les palanquées (plafonnées par leurs prérogatives ; les valeurs modifiées à la main sont conservées).
- Nouveau logo (pavillon de plongée Alpha) dans la navigation, en favicon et en icône d'appli (iPhone, Android).
- Glisser-déposer des plongeurs entre palanquées (souris, ou appui long sur écran tactile) ; déposer sur « Guide / Moniteur » pour désigner l'encadrant.
- Corrige le débordement horizontal des écrans Sortie et Palanquées sur smartphone.
- Deux types de plongée seulement : **Exploration** ou **Formation** (ouverte à tous). Une palanquée d'exploration est autonome sans guide, un baptême avec un débutant, encadrée sinon. Le générateur choisit lui-même guides, moniteurs et autonomes selon les niveaux.
- Directeur de plongée choisi parmi les participants présents ; interrupteur « Le DP plonge / reste en surface ».
- MF1 et MF2 deviennent des niveaux à part entière (plus de « N4 / GP + E3 »).
- Nitrox confirmé (et sa formation) réservé aux N2 et plus.
- Dépôt simplifié (projet personnel), README orienté utilisateurs, appli pensée pour ordinateur, tablette et smartphone.
- Version de test publiée sur /palanke/dev/ (branche dev), séparée de la production.

## [0.2.0] – 2026-12-04
- Règles alignées sur le Code du sport consolidé (arrêté du 17 octobre 2025) : E4 obligatoire en exploration 0-60 m, niveaux E1–E4, âge minimal en autonomie, plongeur supplémentaire GP, nitrox PN / PN-C, qualification du DP.
- Formation N4 : E3 jusqu'à 40 m, E4 au-delà.
- Nouveau style (navigation latérale, police Atkinson Hyperlegible), plus de menus déroulants, choix contraints par niveau.
- Projet structuré (`src/`, tests, CI, déploiement GitHub Pages).

## [0.1.0] – 2026-12-04
- Première version : plongeurs, sorties, palanquées automatiques, fiche de sécurité.
