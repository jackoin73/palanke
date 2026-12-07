<!-- Une PR = un seul changement, idéalement moins de 300 lignes (hors tests). Plus gros ? Découper : voir docs/WORKFLOW.md. -->

## Pourquoi

Issue #

## Ce qui change

-

## Pour tester

<!-- Sur /palanke/dev/ après la fusion : écran, gestes, résultat attendu. -->

-

## Vérifications

- [ ] `npm run check` vert (et `npm run test:e2e` si l'interface change)
- [ ] Un test pour chaque règle ou fonctionnalité ajoutée ou modifiée
- [ ] Aucune assertion existante modifiée ou supprimée (sinon : laquelle, pourquoi, accord de l'utilisateur)
- [ ] Ligne dans `CHANGELOG.md` (« Non publié ») si le changement est visible
- [ ] Règle réglementaire : article cité dans `rules.js` et `docs/REGLES.md`
