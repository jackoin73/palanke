/**
 * Palanké — données lues : vérification, nettoyage et mise à niveau.
 *
 * Toute donnée qui entre dans l'appli passe par ici : stockage du navigateur, sauvegarde restaurée,
 * fichier de sortie reçu d'un autre appareil, données d'exemple. Un fichier peut venir de n'importe qui :
 * on n'en garde que des valeurs du bon type et du bon format (identifiants, dates, heures, nombres,
 * niveaux connus…), et les références à des plongeurs inconnus sont retirées. L'affichage échappe en plus
 * chaque valeur (escapeHtml) : un fichier piégé ne peut ni exécuter de code ni casser l'écran.
 *
 * Les anciens formats enregistrés par les versions précédentes sont convertis au passage (migrateDiver,
 * migrateOuting). Dépend de js/utils.js (newId) et de js/rules.js (niveaux, qualifications) ;
 * SHARED_OUTING_TYPE est défini dans js/backup.js.
 */

/* =========================================================================
 * Valeurs élémentaires
 * ========================================================================= */

/** Identifiant : lettres, chiffres, - et _ (les identifiants créés par l'appli en sont un cas particulier). */
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;
/** Date AAAA-MM-JJ. */
const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
/** Heure HH:MM. */
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Longueur maximale d'un texte libre (nom, site, paliers…). */
const MAX_TEXT_LENGTH = 200;
/** Longueur maximale de la remarque d'une palanquée : elle doit tenir dans la case du numéro sur la fiche. */
const MAX_REMARK_LENGTH = 120;

/**
 * Identifiant valide ? (Les noms des propriétés des objets JavaScript, comme « constructor »,
 * sont refusés : ils serviraient de clés dans `parts`.)
 * @param {*} value
 */
const isValidId = (value) => typeof value === 'string' && ID_PATTERN.test(value) && !(value in Object.prototype);

/**
 * Texte libre : une chaîne (ou un nombre), raccourcie ; sinon ''.
 * @param {*} value
 * @returns {string}
 */
function cleanText(value, maxLength = MAX_TEXT_LENGTH) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return typeof value === 'string' ? value.slice(0, maxLength) : '';
}

/**
 * Date AAAA-MM-JJ, ou '' si la valeur n'en est pas une.
 * @param {*} value
 * @returns {string}
 */
const cleanDate = (value) => (typeof value === 'string' && DATE_PATTERN.test(value) ? value : '');

/**
 * Heure HH:MM, ou ''.
 * @param {*} value
 * @returns {string}
 */
const cleanTime = (value) => (typeof value === 'string' && TIME_PATTERN.test(value) ? value : '');

/**
 * Nombre saisi (profondeur, durée…) : gardé tel quel (nombre, ou texte d'un champ de saisie) s'il est
 * compris entre `min` et `max` ; sinon `fallback`.
 * @param {*} value
 * @param {number} min
 * @param {number} max
 * @param {number|''} [fallback='']
 * @returns {number|string}
 */
function cleanNumber(value, min, max, fallback = '') {
  if (value === '' || value == null) return fallback;
  const isNumeric = typeof value === 'number' || (typeof value === 'string' && /^\s*\d+([.,]\d+)?\s*$/.test(value));
  const number = typeof value === 'string' ? Number(value.replace(',', '.')) : value;
  return isNumeric && Number.isFinite(number) && number >= min && number <= max ? value : fallback;
}

/**
 * Nombre gardé par cleanNumber (nombre, ou texte saisi avec un point ou une virgule) converti en nombre :
 * « 25,5 » → 25.5.
 * @param {number|string} value
 * @returns {number}
 */
const toNumber = (value) => (typeof value === 'number' ? value : Number(value.replace(',', '.')));

/**
 * Valeur parmi les clés autorisées, sinon `fallback`.
 * @param {*} value
 * @param {string[]} allowed
 * @param {string} fallback
 */
const cleanChoice = (value, allowed, fallback) => (typeof value === 'string' && allowed.includes(value) ? value : fallback);

/** Objet simple (ni tableau, ni null) ? */
const isPlainObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/* =========================================================================
 * Plongeurs
 * ========================================================================= */

/**
 * Plongeur lu d'un fichier : champs de base au bon type, puis anciens formats convertis
 * et valeurs impossibles (niveau inconnu, qualification incohérente…) corrigées.
 * @param {*} raw
 * @returns {?Diver} null si ce n'est pas un plongeur
 */
function cleanDiver(raw) {
  if (!isPlainObject(raw)) return null;
  const diver = {
    id: isValidId(raw.id) ? raw.id : newId(),
    nom: cleanText(raw.nom),
    prenom: cleanText(raw.prenom),
    niv: cleanText(raw.niv, 10),
    enc: cleanText(raw.enc, 10),
    ext: Array.isArray(raw.ext) ? raw.ext.map((code) => cleanText(code, 10)) : undefined,
    nx: cleanText(raw.nx, 10),
    form: cleanText(raw.form, 20),
    fnx: raw.fnx === true,
    dn: cleanDate(raw.dn),
    caci: cleanDate(raw.caci),
    tel: cleanText(raw.tel, 40),
  };
  if (diver.ext === undefined) delete diver.ext; // reconstruit par migrateDiver depuis l'ancien champ « apt »
  if (Array.isArray(raw.apt)) diver.apt = raw.apt.map((code) => cleanText(code, 10));
  if (raw.min === true) diver.min = true;

  migrateDiver(diver);

  // Valeurs connues uniquement (après conversion des anciens formats).
  diver.niv = cleanChoice(diver.niv, Object.keys(LEVEL_LABELS), 'N1');
  diver.enc = cleanChoice(diver.enc, Object.keys(TEACHING_LABELS), '');
  if (!isTeachingAllowed(diver.niv, diver.enc)) diver.enc = '';
  diver.nx = cleanChoice(diver.nx, ['', 'PN', 'PNC'], '');
  if (!isNitroxAllowed(diver.niv, diver.nx)) diver.nx = 'PN';
  const allowedExtras = EXTRA_QUALIFICATIONS[diver.niv] || [];
  diver.ext = [...new Set(diver.ext.filter((code) => allowedExtras.includes(code)))];
  diver.form = cleanChoice(diver.form, Object.keys(TRAINING_DEPTH), ''); // brevet ou qualification connu
  if (!canTrainNitrox(diver)) diver.fnx = false;
  return diver;
}

/**
 * Met à niveau un plongeur enregistré par une ancienne version de l'appli (sans effet sur une fiche à jour).
 * @param {Diver} diver modifié sur place
 */
function migrateDiver(diver) {
  // Anciennes versions : E2 / E3 / E4 étaient des niveaux de plongeur.
  if (['E2', 'E3', 'E4'].includes(diver.niv)) {
    diver.enc = diver.niv;
    diver.niv = 'N4';
  }

  // Anciennes versions : liste « apt » mêlant aptitudes et qualifications.
  const oldAptitudes = diver.apt || [];
  delete diver.apt;
  if (oldAptitudes.includes('E1') && !diver.enc) diver.enc = 'E1';

  // Qualification d'enseignant : E1..E4 → INI / MF1 / MF2, puis cohérence avec le niveau.
  diver.enc = { E1: 'INI', E2: 'INI', E3: 'MF1', E4: 'MF2' }[diver.enc] || diver.enc || '';
  if (!isTeachingAllowed(diver.niv, diver.enc)) diver.enc = '';

  diver.nx = { NX: 'PN', NXC: 'PNC' }[diver.nx] || diver.nx || '';
  diver.ext ??= oldAptitudes.filter((code) => (EXTRA_QUALIFICATIONS[diver.niv] || []).includes(code));
  diver.dn ??= '';

  // Formation : l'ancien champ texte pouvait contenir le nitrox.
  if (diver.form === 'Nitrox conf.') diver.form = '';
  if (diver.form === 'Nitrox') {
    diver.fnx = true;
    diver.form = '';
  }

  // Nitrox confirmé et sa formation réservés aux N2 et plus.
  if (!isNitroxAllowed(diver.niv, diver.nx)) diver.nx = 'PN';
  if (!canTrainNitrox(diver)) diver.fnx = false;
}

/**
 * Liste de plongeurs lue d'un fichier : plongeurs valides, identifiants uniques
 * (un identifiant en double est remplacé : ses références éventuelles sont alors perdues).
 * @param {*} raw
 * @returns {Diver[]}
 */
function cleanDivers(raw) {
  const seen = new Set();
  return (Array.isArray(raw) ? raw : []).map(cleanDiver).filter(Boolean).map((diver) => {
    if (seen.has(diver.id)) diver.id = newId();
    seen.add(diver.id);
    return diver;
  });
}

/* =========================================================================
 * Sorties et palanquées
 * ========================================================================= */

/** Durée de référence par défaut des palanquées (min). */
const DEFAULT_DURATION = 45;

/**
 * Valeurs permises des champs numériques d'une sortie : [minimum, maximum, valeur si invalide].
 * Profondeur en m, durée en min.
 */
const OUTING_NUMBER_FIELDS = { n: [1, 99, 1], prof: [0, 200, ''], duree: [1, 999, DEFAULT_DURATION] };

/**
 * Valeurs permises des champs numériques d'une palanquée : [minimum, maximum, valeur si invalide].
 * Profondeurs en m, durées en min, oxygène en % (21 = air).
 */
const GROUP_NUMBER_FIELDS = { pp: [0, 200, ''], dp: [0, 999, ''], gaz: [21, 100, 21], pr: [0, 200, ''], dr: [0, 999, ''] };

/**
 * Champ numérique d'une palanquée (saisi ou lu d'un fichier), dans ses limites.
 * @param {'pp'|'dp'|'gaz'|'pr'|'dr'} field
 * @param {*} value
 */
const cleanGroupNumber = (field, value) => cleanNumber(value, ...GROUP_NUMBER_FIELDS[field]);

/**
 * Nombre saisi au-delà du maximum de son champ : presque toujours une faute de frappe (255 pour 25).
 * Il est refusé, la valeur précédente est gardée ; renvoie le message qui l'explique, ou null si la valeur
 * ne dépasse pas.
 * @param {string} value valeur saisie
 * @param {number} max
 * @returns {?string}
 */
function tooLargeNumberMessage(value, max) {
  return Number(String(value).replace(',', '.')) > max ? `« ${value} » : ${max} au maximum. La valeur précédente est gardée.` : null;
}

/**
 * Palanquée lue d'un fichier. Seuls les plongeurs connus et pas encore placés dans la sortie sont gardés.
 * @param {*} raw
 * @param {Set<string>} knownIds identifiants des plongeurs du fichier
 * @param {Set<string>} placedIds plongeurs déjà placés dans une palanquée de la sortie (complété ici)
 * @returns {?Group}
 */
function cleanGroup(raw, knownIds, placedIds) {
  if (!isPlainObject(raw)) return null;
  const takeDiver = (id) => {
    if (!knownIds.has(id) || placedIds.has(id)) return false;
    placedIds.add(id);
    return true;
  };
  const leader = takeDiver(raw.g) ? raw.g : null;
  const group = {
    id: isValidId(raw.id) ? raw.id : newId(),
    t: raw.t === 'ENS' ? 'ENS' : 'PE', // anciens types PA / BAP : désormais déduits de la composition
    g: leader,
    m: (Array.isArray(raw.m) ? raw.m : []).filter(takeDiver),
    pp: cleanGroupNumber('pp', raw.pp),
    dp: cleanGroupNumber('dp', raw.dp),
    gaz: cleanGroupNumber('gaz', raw.gaz),
    hi: cleanTime(raw.hi),
    hs: cleanTime(raw.hs),
    pr: cleanGroupNumber('pr', raw.pr),
    dr: cleanGroupNumber('dr', raw.dr),
    pl: cleanText(raw.pl),
    der: raw.der === true,
  };
  // Remarque du DP : champ facultatif, absent des palanquées qui n'en ont pas.
  const remark = cleanText(raw.rq, MAX_REMARK_LENGTH).trim();
  if (remark) group.rq = remark;
  return group;
}

/**
 * Sortie lue d'un fichier : champs au bon format, participants et palanquées limités aux plongeurs connus,
 * anciens formats convertis.
 * @param {*} raw
 * @param {Set<string>} knownIds identifiants des plongeurs du fichier
 * @returns {?Outing}
 */
function cleanOuting(raw, knownIds) {
  if (!isPlainObject(raw)) return null;
  const parts = {};
  for (const [id, activity] of Object.entries(isPlainObject(raw.parts) ? raw.parts : {})) {
    if (knownIds.has(id) && typeof activity === 'string') parts[id] = activity;
  }
  const placedIds = new Set();
  const outing = {
    id: isValidId(raw.id) ? raw.id : newId(),
    date: cleanDate(raw.date),
    site: cleanText(raw.site),
    n: cleanNumber(raw.n, ...OUTING_NUMBER_FIELDS.n),
    prof: cleanNumber(raw.prof, ...OUTING_NUMBER_FIELDS.prof),
    duree: cleanNumber(raw.duree, ...OUTING_NUMBER_FIELDS.duree),
    dp: knownIds.has(raw.dp) ? raw.dp : '',
    dpS: raw.dpS === true,
    bateau: cleanText(raw.bateau),
    parts,
    pals: (Array.isArray(raw.pals) ? raw.pals : []).map((group) => cleanGroup(group, knownIds, placedIds)).filter(Boolean),
  };
  if (typeof raw.secours === 'string') outing.secours = cleanText(raw.secours); // ancien champ, plus affiché
  migrateOuting(outing);
  return outing;
}

/**
 * Met à niveau une sortie enregistrée par une ancienne version de l'appli.
 * @param {Outing} outing modifiée sur place
 */
function migrateOuting(outing) {
  // Anciennes activités : ENC (encadrant), PA, BAP → exploration ; SUR (surface) → interrupteur du DP.
  for (const id in outing.parts) {
    const activity = outing.parts[id];
    if (activity === 'SUR') {
      if (id === outing.dp) {
        outing.dpS = true;
        outing.parts[id] = 'PE';
      } else {
        delete outing.parts[id];
      }
    } else if (activity !== 'ENS') {
      outing.parts[id] = 'PE';
    }
  }
}

/**
 * Liste de sorties : sorties valides, identifiants uniques.
 * @param {*} raw
 * @param {Set<string>} knownIds
 * @returns {Outing[]}
 */
function cleanOutings(raw, knownIds) {
  const seen = new Set();
  return (Array.isArray(raw) ? raw : []).map((outing) => cleanOuting(outing, knownIds)).filter(Boolean).map((outing) => {
    if (seen.has(outing.id)) outing.id = newId();
    seen.add(outing.id);
    return outing;
  });
}

/* =========================================================================
 * Paramètres du DP (écran Paramètres)
 * ========================================================================= */

/**
 * Préférences du DP, enregistrées avec les données (et donc dans les sauvegardes).
 * @typedef {Object} Settings
 * @property {number} ppo2       PpO₂ maximale au nitrox (bar, voir PPO2_CHOICES dans js/rules.js).
 * @property {number|'off'} retard Délai de l'alerte « Sortie prévue dépassée » (min, voir OVERDUE_DELAY_CHOICES),
 *                               ou 'off' : alerte désactivée.
 * @property {'mineurs'|'tous'|'jamais'} age  Âge affiché à côté des plongeurs : mineurs seulement, tous, jamais.
 * @property {boolean} nitrox    Étiquette « Nitrox » / « Nitrox conf. » affichée à côté des plongeurs.
 * @property {boolean} formation Formation en cours (« → N3 ») affichée à côté des plongeurs.
 * @property {number} prof       Profondeur max du site d'une nouvelle sortie (m).
 * @property {number} duree      Durée de référence d'une nouvelle sortie (min).
 */

/** Choix possibles de l'âge affiché. */
const AGE_DISPLAY_CHOICES = ['mineurs', 'tous', 'jamais'];

/** @returns {Settings} paramètres par défaut (ceux de l'appli avant l'écran Paramètres) */
const defaultSettings = () => ({
  ppo2: REGULATORY_MAX_PPO2,
  retard: DEFAULT_OVERDUE_DELAY,
  age: 'mineurs',
  nitrox: true,
  formation: true,
  prof: 40,
  duree: DEFAULT_DURATION,
});

/**
 * Paramètres lus d'un fichier : chaque valeur inconnue ou invalide est remplacée par sa valeur par défaut.
 * @param {*} raw
 * @returns {Settings}
 */
function cleanSettings(raw) {
  const settings = defaultSettings();
  if (!isPlainObject(raw)) return settings;
  if (PPO2_CHOICES.includes(raw.ppo2)) settings.ppo2 = raw.ppo2;
  if (OVERDUE_DELAY_CHOICES.includes(raw.retard)) settings.retard = raw.retard;
  settings.age = cleanChoice(raw.age, AGE_DISPLAY_CHOICES, settings.age);
  if (typeof raw.nitrox === 'boolean') settings.nitrox = raw.nitrox;
  if (typeof raw.formation === 'boolean') settings.formation = raw.formation;
  settings.prof = toNumber(cleanNumber(raw.prof, ...OUTING_NUMBER_FIELDS.prof.slice(0, 2), settings.prof));
  settings.duree = toNumber(cleanNumber(raw.duree, ...OUTING_NUMBER_FIELDS.duree.slice(0, 2), settings.duree));
  return settings;
}

/* =========================================================================
 * Sites de plongée favoris
 * ========================================================================= */

/**
 * Site de plongée favori : remplit en un geste les champs d'une sortie (voir js/views/sites.js).
 * @typedef {Object} FavoriteSite
 * @property {string} id
 * @property {string} nom            Nom du site.
 * @property {number|string} prof    Profondeur max du site (m) ou ''.
 * @property {string} bateau         Bateau / lieu ('' : celui de la sortie est gardé).
 */

/** Nombre maximal de sites favoris lus d'un fichier. */
const MAX_FAVORITE_SITES = 100;

/**
 * Sites favoris lus d'un fichier : sites avec un nom, identifiants uniques, sans doublon de nom.
 * @param {*} raw
 * @returns {FavoriteSite[]}
 */
function cleanFavoriteSites(raw) {
  const ids = new Set();
  const names = new Set();
  const sites = [];
  for (const site of Array.isArray(raw) ? raw.slice(0, MAX_FAVORITE_SITES) : []) {
    if (!isPlainObject(site)) continue;
    const name = cleanText(site.nom).trim();
    if (!name || names.has(simplifiedText(name))) continue;
    const id = isValidId(site.id) && !ids.has(site.id) ? site.id : newId();
    ids.add(id);
    names.add(simplifiedText(name));
    sites.push({ id, nom: name, prof: cleanNumber(site.prof, ...OUTING_NUMBER_FIELDS.prof.slice(0, 2)), bateau: cleanText(site.bateau).trim() });
  }
  return sites;
}

/* =========================================================================
 * Fichiers complets
 * ========================================================================= */

/**
 * Données de l'appli (stockage du navigateur, sauvegarde, données d'exemple), nettoyées. Une sauvegarde
 * sans paramètres (versions précédentes) reçoit les paramètres par défaut.
 * @param {*} raw objet lu (JSON.parse)
 * @returns {AppState}
 * @throws {Error} si ce ne sont pas des données Palanké (pas de liste de plongeurs)
 */
function cleanAppState(raw) {
  if (!isPlainObject(raw) || !Array.isArray(raw.divers)) throw new Error('pas des données Palanké');
  const divers = cleanDivers(raw.divers);
  const sorties = cleanOutings(raw.sorties, new Set(divers.map((diver) => diver.id)));
  const data = {
    club: cleanText(raw.club),
    divers,
    sorties,
    cur: sorties.some((outing) => outing.id === raw.cur) ? raw.cur : sorties.at(-1)?.id || null,
    reglages: cleanSettings(raw.reglages),
    sites: cleanFavoriteSites(raw.sites),
  };
  if (raw.sheetOrientation === 'portrait' || raw.sheetOrientation === 'paysage') data.sheetOrientation = raw.sheetOrientation;
  return data;
}

/**
 * Fichier de sortie partagée (voir buildSharedOuting dans js/backup.js), nettoyé : la sortie ne fait
 * référence qu'aux plongeurs du fichier.
 * @param {*} raw objet lu (JSON.parse)
 * @returns {{palanke: string, version: number, club: string, sortie: Outing, divers: Diver[]}}
 * @throws {Error} si ce n'est pas un fichier de sortie partagée
 */
function cleanSharedOuting(raw) {
  if (!isPlainObject(raw) || raw.palanke !== SHARED_OUTING_TYPE || !Array.isArray(raw.divers) || !isPlainObject(raw.sortie)) {
    throw new Error('pas une sortie Palanké');
  }
  const divers = cleanDivers(raw.divers);
  return {
    palanke: SHARED_OUTING_TYPE,
    version: 1,
    club: cleanText(raw.club),
    sortie: cleanOuting(raw.sortie, new Set(divers.map((diver) => diver.id))),
    divers,
  };
}
