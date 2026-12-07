// @ts-check
/**
 * Palanké — numéro de version de l'appli.
 *
 * `__APP_VERSION__` est remplacé au déploiement (voir .github/workflows/deploy.yml et scripts/version.mjs) :
 *  - production : version de package.json, ex. « 1.0.0 » ;
 *  - version de test : dernière version publiée + nombre de changements fusionnés dans dev depuis,
 *    ex. « 1.0.0+dev.3 », affiché dans l'encart « VERSION DE TEST » en haut à droite.
 * En local (npm start, file://), il n'est pas remplacé : aucun numéro n'est affiché.
 */
const APP_VERSION = '__APP_VERSION__';

/** Numéro de version, ou chaîne vide s'il n'a pas été renseigné au déploiement. */
const appVersion = () => (APP_VERSION.startsWith('__') ? '' : APP_VERSION);
