# Règles appliquées

Source : **Code du sport**, partie réglementaire (arrêtés), art. A322-71 à A322-97 et annexes III-14 à III-17,
texte consolidé incluant l'**arrêté du 17 octobre 2025** (compilation FSGT, octobre 2025).
Implémentation : [`src/js/rules.js`](../src/js/rules.js) — chaque règle est couverte par [`tests/unit/rules.test.mjs`](../tests/unit/rules.test.mjs).

## Aptitudes (annexes III-14a / III-14b)

| Brevet | Encadré | Autonomie |
|---|---|---|
| Débutant | 0-6 m | — |
| N1 | PE-20 | (PA-12, PA-20 en qualification complémentaire ; PE-40) |
| N2 | PE-40 | PA-20 (PA-40, PE-60 en complément) |
| N3, N4, N5 | PE-60 | PA-60 |

## Enseignants (annexe III-15b)

Initiateur = **E1** · Initiateur + GP = **E2** · MF1 = **E3** · MF2 = **E4**. GP / P4 = guide de palanquée.

## Exploration (annexe III-16b, III-17c au nitrox)

| Espace | Encadrant | Encadrés | Autonomie |
|---|---|---|---|
| 0-6 m | E1 ou GP | 4 (+1) | — |
| 0-12 / 0-20 m | E2 ou GP | 4 (+1) | 3 max |
| 0-40 m | E3 ou GP | 4 (+1) | 3 max |
| 0-60 m | **E4** | 4 (+1 au nitrox seulement) | 3 max |

(+1) : plongeur supplémentaire au minimum GP / P4.

## Enseignement (annexe III-16a, III-17b au nitrox)

| Espace | Enseignant | Élèves |
|---|---|---|
| Baptême (0-6 m) | E1 | 1 (+1) |
| 0-6 m | E1 | 4 (+1) |
| 0-12 / 0-20 m (formation PE-20, PA-12, PA-20) | E2 | 4 (+1) |
| 0-40 m (formation PE-40, PA-40) | E3 | 4 (+1) |
| 0-60 m (formation PE-60, PA-60) | E4 | 4 |

**Formation N4** : élèves déjà PE-60 / PA-60 ; un E3 peut les former jusqu'à 40 m, un E4 est requis au-delà
(le générateur ramène la palanquée à 40 m s'il n'y a pas d'E4 disponible).

## Autonomie et âge (art. A322-73, A322-89)

PA-12 / PA-20 : 16 ans minimum · PA-40 : 17 ans · PA-60 : majeur. 2 à 3 plongeurs.

## Nitrox (art. A322-92, A322-95, annexes III-17)

- PN : mélanges ≤ 40 % d'O₂ ; au-delà : PN-C.
- L'encadrant doit être PN-C ; enseignement et baptême au nitrox : **E2 + PN-C** minimum.
- PpO₂ max 1,6 bar ; 60 m max. Le DP peut choisir une PpO₂ maximale plus prudente dans les **Paramètres**
  (1,2 à 1,6 bar, jamais au-delà) : la profondeur max contrôlée est alors `⌊(PpO₂ / part d'O₂ − 1) × 10⌋`
  (ex. nitrox 32 % : 40 m à 1,6 bar, 33 m à 1,4 bar).
- PN accessible dès le N1 ; **PN-C** (et sa formation) **à partir du N2** (conditions d'accès FFESSM).

## Directeur de plongée (art. A322-72, annexe III-15a)

- Exploration : N5 (ou MF1 / MF2).
- Dès qu'il y a de l'enseignement (y compris baptême) : MF1 minimum.
- Plongée au nitrox : DP PN-C.
- La fiche de sécurité (noms, aptitudes, fonctions, paramètres prévus et réalisés) est conservée un an.

## Choix d'interprétation

- Une palanquée d'**exploration** avec un débutant est contrôlée comme un **baptême** (enseignant requis) ; sans guide, comme une **autonomie** si tous ses plongeurs ont une aptitude PA ; sinon comme une exploration encadrée, non conforme tant qu'il n'y a pas de guide.
- Les messages de non-conformité affichés ne citent pas les articles ; les références sont dans ce document et dans les commentaires de `rules.js`.
- Générateur : un plongeur est guidé si son aptitude en autonomie (et son âge) l'empêche d'aller aussi profond qu'encadré ; sinon il plonge en autonomie. S'il manque des guides, ceux qui ont une aptitude PA plongent en autonomie, moins profond.
- Générateur, choix « logiques » (au-delà des règles) :
  - formations les plus exigeantes servies d'abord, chacune par l'enseignant le moins qualifié qui suffit ; une formation n'est jamais moins profonde que ce que l'élève fait déjà en exploration encadrée (limité à 40 m) — sinon les élèves rejoignent une autre formation qui a de la place, ou restent à placer ;
  - élèves sans formation renseignée groupés par niveau ;
  - baptêmes confiés d'abord aux enseignants venus enseigner ;
  - guides choisis selon la profondeur à laquelle ils peuvent guider (un GP avant un Initiateur).
- Le générateur ne propose que des palanquées **conformes** : un plongeur qui ne peut pas être placé légalement (CACI expiré, encadrant ou enseignant manquant) reste « À placer », au DP de décider. « Compléter » applique la même logique aux seuls plongeurs non placés : ils rejoignent d'abord une palanquée existante qui a de la place (sans en changer la nature ni la profondeur, et en la gardant conforme), ou en redeviennent l'encadrant s'il lui manque ; sinon de nouvelles palanquées sont créées.

- Nitrox dans l'espace 0-6 m (absent des tableaux) : traité comme 0-12 m.
- Initiateur ouvert à partir du N2 (règle d'accès FFESSM, absente du Code du sport).
- Le DP peut toujours passer outre une règle bloquante (« dérogation DP ») : elle est inscrite sur la fiche.
- Alerte « Sortie prévue dépassée » (choix de l'appli, pas une règle du Code du sport) : palanquée encore à l'eau
  après son heure d'immersion + sa durée prévue, plus un délai choisi par le DP dans les Paramètres
  (0, 5, 10 ou 15 min ; 5 par défaut), ou désactivée.
