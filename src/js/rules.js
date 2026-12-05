/**
 * Palanké — référentiel réglementaire et contrôles des palanquées.
 *
 * Source : Code du sport, art. A322-71 à A322-97 et annexes III-14 à III-17
 * (texte consolidé, arrêté du 17 octobre 2025), complété par les conditions
 * d'accès FFESSM quand le Code du sport ne dit rien. Le détail de chaque règle
 * est documenté dans docs/REGLES.md et testé dans tests/unit/rules.test.mjs.
 *
 * Ce fichier ne touche ni au DOM ni au stockage : uniquement des données et des
 * fonctions pures. Il a besoin de quatre fonctions définies ailleurs
 * (js/utils.js et js/state.js dans l'appli, tests/unit/load.mjs dans les tests) :
 * `todayIso()`, `displayName(diver)`, `findDiver(id)` et `currentSettings()` (paramètres du DP).
 */

/* =========================================================================
 * Modèle de données (tel qu'il est enregistré dans le navigateur)
 * Les noms des champs sont courts et en français : ils sont conservés tels
 * quels pour rester compatibles avec les sauvegardes existantes.
 * ========================================================================= */

/**
 * Un plongeur du fichier du club.
 * @typedef {Object} Diver
 * @property {string} id
 * @property {string} nom
 * @property {string} prenom
 * @property {'DEB'|'N1'|'N2'|'N3'|'N4'|'N5'} niv  Niveau de plongeur (DEB = débutant, jamais breveté).
 * @property {''|'INI'|'MF1'|'MF2'} enc               Qualification d'enseignant (Initiateur, MF1, MF2).
 * @property {string[]} ext                           Qualifications complémentaires (PA12, PA20, PE40, PA40, PE60).
 * @property {''|'PN'|'PNC'} nx                       Nitrox : PN (≤ 40 % d'O₂) ou PN-C (confirmé).
 * @property {string} form                            Brevet ou qualification en cours de formation ('' si aucun).
 * @property {boolean} fnx                            En formation nitrox (PN, ou PN-C s'il est déjà PN).
 * @property {string} dn                              Date de naissance (AAAA-MM-JJ) ou ''.
 * @property {string} caci                            Fin de validité du certificat médical (AAAA-MM-JJ) ou ''.
 * @property {string} tel
 * @property {boolean} [min]                          Ancien format : « mineur » sans date de naissance.
 */

/**
 * Une palanquée. Attention : `dp` est ici la durée prévue, pas le directeur de plongée.
 * @typedef {Object} Group
 * @property {string} id
 * @property {'PE'|'ENS'} t     Type choisi : exploration (PE) ou formation (ENS).
 * @property {?string} g        Identifiant du guide / moniteur / enseignant (null : pas d'encadrant).
 * @property {string[]} m       Identifiants des autres plongeurs.
 * @property {number|string} pp  Profondeur prévue (m).
 * @property {number|string} dp  Durée prévue (min).
 * @property {number|string} gaz Pourcentage d'oxygène (21 = air).
 * @property {string} hi        Heure d'immersion (HH:MM).
 * @property {string} hs        Heure de sortie (HH:MM).
 * @property {number|string} pr  Profondeur réelle (m).
 * @property {number|string} dr  Durée réelle (min).
 * @property {string} pl        Paliers effectués.
 * @property {boolean} der      Dérogation : le DP accepte la palanquée malgré les erreurs.
 * @property {string} [rq]      Remarque du DP, écrite sur la fiche de sécurité (case du numéro). Sans effet
 *                              sur les contrôles ni sur la génération : elle remplace l'annotation au stylo.
 */

/**
 * Une plongée (sortie). Attention : `dp` est ici le directeur de plongée.
 * @typedef {Object} Outing
 * @property {string} id
 * @property {string} date       AAAA-MM-JJ.
 * @property {string} site
 * @property {number|string} n   Numéro de la plongée dans la journée.
 * @property {number|string} prof  Profondeur maximale du site (m).
 * @property {number|string} duree Durée de référence des palanquées (min).
 * @property {string} dp         Identifiant du directeur de plongée.
 * @property {boolean} [dpS]     Le DP reste en surface (il n'est placé dans aucune palanquée).
 * @property {string} bateau
 * @property {string} [secours]  Ancien champ « moyens de secours », plus affiché (conservé dans les anciennes sauvegardes).
 * @property {Object<string, 'PE'|'ENS'>} parts  Participants présents → activité (exploration ou formation).
 * @property {Group[]} pals      Palanquées.
 */

/* =========================================================================
 * Paramètres de sécurité choisis par le DP (écran Paramètres)
 * Le DP peut être plus prudent que la réglementation, jamais moins.
 * ========================================================================= */

/** PpO₂ maximale au nitrox (bar) : 1,6 bar, maximum admis (art. A322-92 ; voir docs/REGLES.md). */
const REGULATORY_MAX_PPO2 = 1.6;

/** PpO₂ maximales proposées au DP (bar). */
const PPO2_CHOICES = [1.2, 1.3, 1.4, 1.5, 1.6];

/** Délai par défaut de l'alerte « Sortie prévue dépassée » (min après l'heure de sortie prévue). */
const DEFAULT_OVERDUE_DELAY = 5;

/** Alerte de retard désactivée par le DP (choix « Désactivée » des paramètres). */
const OVERDUE_ALERT_OFF = 'off';

/** Délais d'alerte de retard proposés au DP (min), ou alerte désactivée. */
const OVERDUE_DELAY_CHOICES = [0, 5, 10, 15, OVERDUE_ALERT_OFF];

/**
 * PpO₂ maximale retenue par le DP (bar), jamais au-dessus du maximum réglementaire.
 * @returns {number}
 */
function maxOxygenPressure() {
  const chosen = +currentSettings()?.ppo2;
  return PPO2_CHOICES.includes(chosen) ? chosen : REGULATORY_MAX_PPO2;
}

/**
 * Délai de l'alerte de retard choisi par le DP (min), ou OVERDUE_ALERT_OFF s'il l'a désactivée.
 * @returns {number|string}
 */
function overdueDelay() {
  const chosen = currentSettings()?.retard;
  return OVERDUE_DELAY_CHOICES.includes(chosen) ? chosen : DEFAULT_OVERDUE_DELAY;
}

/**
 * Profondeur maximale d'un nitrox pour une PpO₂ donnée (arrondie au mètre inférieur) :
 * PpO₂ = (profondeur / 10 + 1) × part d'O₂, d'où profondeur = (PpO₂ / part d'O₂ − 1) × 10.
 * Calcul en dixièmes de bar, pour éviter les erreurs d'arrondi (1,6 × 100 ≠ 160 en virgule flottante).
 * @param {number} oxygen pourcentage d'O₂
 * @param {number} ppo2 bar
 * @returns {number} m
 */
function maxNitroxDepth(oxygen, ppo2) {
  const tenthsOfBar = Math.round(ppo2 * 10);
  return Math.floor((tenthsOfBar * 100) / oxygen - 10);
}

/** PpO₂ écrite à la française : 1.4 → « 1,4 ». */
const formatPressure = (ppo2) => String(ppo2).replace('.', ',');

/**
 * Résultat d'un contrôle réglementaire.
 * @typedef {Object} Finding
 * @property {boolean} isBlocking  true : non conforme (erreur) ; false : simple avertissement.
 * @property {string} message      Texte affiché au DP.
 */

/* =========================================================================
 * Niveaux et qualifications
 * ========================================================================= */

/** Libellés des niveaux de plongeur. */
const LEVEL_LABELS = { DEB: 'Débutant', N1: 'N1', N2: 'N2', N3: 'N3', N4: 'N4 / GP', N5: 'N5' };

/** Libellés des niveaux affichés : MF1 et MF2 remplacent le niveau de plongeur (ils sont au moins N4 / GP). */
const DISPLAY_LEVEL_LABELS = { ...LEVEL_LABELS, MF1: 'MF1', MF2: 'MF2' };

/** Libellés des qualifications d'enseignant (annexe III-15b). */
const TEACHING_LABELS = { '': 'Aucune', INI: 'Initiateur', MF1: 'MF1', MF2: 'MF2' };

/** Niveaux qui donnent la qualification de guide de palanquée (GP / P4). */
const GUIDE_LEVELS = ['N4', 'N5'];

/** Profondeur maximale en exploration encadrée selon le niveau (annexe III-14b). */
const SUPERVISED_DEPTH = { DEB: 6, N1: 20, N2: 40, N3: 60, N4: 60, N5: 60 };

/** Profondeur maximale en autonomie selon le niveau (annexe III-14b). */
const AUTONOMOUS_DEPTH = { DEB: 0, N1: 0, N2: 20, N3: 60, N4: 60, N5: 60 };

/** Qualifications complémentaires FFESSM proposées selon le niveau. */
const EXTRA_QUALIFICATIONS = { N1: ['PA12', 'PA20', 'PE40'], N2: ['PA40', 'PE60'] };

/** Brevet suivant, proposé comme formation en cours. */
const NEXT_LEVEL = { DEB: ['N1'], N1: ['N2'], N2: ['N3'], N3: ['N4'], N4: [], N5: [] };

/** Profondeur à laquelle se déroule chaque formation (brevet ou qualification visé). */
const TRAINING_DEPTH = { N1: 20, N2: 40, N3: 60, N4: 60, PA12: 12, PA20: 20, PE40: 40, PA40: 40, PE60: 60 };

/** Le niveau donné est-il MF1 ou MF2 (moniteur fédéral) ? */
const isMonitorLevel = (key) => key === 'MF1' || key === 'MF2';

/**
 * Clé du niveau à afficher : MF1 / MF2 pour un moniteur, sinon le niveau de plongeur.
 * @param {Diver} diver
 * @returns {string} clé de DISPLAY_LEVEL_LABELS
 */
const displayLevel = (diver) => (isMonitorLevel(diver.enc) ? diver.enc : diver.niv);

/**
 * Nitrox confirmé (PN-C) : accessible à partir du N2 (conditions d'accès FFESSM).
 * @param {string} level  niveau de plongeur
 * @param {string} nitrox ''|'PN'|'PNC'
 */
const isNitroxAllowed = (level, nitrox) => nitrox !== 'PNC' || !['DEB', 'N1'].includes(level);

/**
 * Le plongeur peut-il être « en formation nitrox » ? Pas un débutant, pas un PN-C (rien au-dessus),
 * et pas un N1 déjà PN (la formation suivante serait le PN-C, réservé aux N2 et plus).
 * @param {Diver} diver
 */
const canTrainNitrox = (diver) =>
  diver.niv !== 'DEB' && diver.nx !== 'PNC' && !(diver.niv === 'N1' && diver.nx === 'PN');

/**
 * La qualification d'enseignant est-elle compatible avec le niveau ?
 * Initiateur : à partir du N2 (conditions d'accès FFESSM) ; MF1 / MF2 : N4 ou N5.
 * @param {string} level
 * @param {string} teaching ''|'INI'|'MF1'|'MF2'
 */
function isTeachingAllowed(level, teaching) {
  if (!teaching) return true;
  if (teaching === 'INI') return level !== 'DEB' && level !== 'N1';
  return GUIDE_LEVELS.includes(level);
}

/**
 * Aptitudes réglementaires d'un plongeur.
 *  - pe : profondeur max en exploration encadrée (niveau ou qualification PE40 / PE60) ;
 *  - pa : profondeur max en autonomie (niveau ou qualification PA12 / PA20 / PA40) ;
 *  - isGuide : guide de palanquée (GP / P4) ;
 *  - teacherLevel : niveau d'enseignant E1 à E4, 0 si non enseignant
 *    (Initiateur = E1, Initiateur + GP = E2, MF1 = E3, MF2 = E4 — annexe III-15b).
 * @param {Diver} diver
 * @returns {{pe: number, pa: number, isGuide: boolean, teacherLevel: number}}
 */
function aptitudes(diver) {
  const extras = diver.ext || [];
  const isGuide = GUIDE_LEVELS.includes(diver.niv);

  const extraPe = extras.includes('PE60') ? 60 : extras.includes('PE40') ? 40 : 0;
  const pe = Math.max(SUPERVISED_DEPTH[diver.niv] || 6, extraPe);

  const extraPa = extras.includes('PA40') ? 40 : extras.includes('PA20') ? 20 : extras.includes('PA12') ? 12 : 0;
  const pa = Math.max(AUTONOMOUS_DEPTH[diver.niv] || 0, extraPa);

  const teacherLevel = { INI: isGuide ? 2 : 1, MF1: 3, MF2: 4 }[diver.enc] || 0;

  return { pe, pa, isGuide, teacherLevel };
}

/**
 * Âge du plongeur à une date donnée.
 * @param {Diver} diver
 * @param {string} [date] AAAA-MM-JJ (aujourd'hui par défaut)
 * @returns {?number} âge en années, 15 pour un ancien « mineur » sans date, null si inconnu
 */
function ageAt(diver, date) {
  if (!diver.dn) return diver.min ? 15 : null;
  // Calcul sur les chiffres de la date (et non avec Date, qui lit « AAAA-MM-JJ » en heure UTC :
  // aux Antilles ou en Polynésie, la date de naissance reculerait d'un jour).
  const [year, month, day] = (date || todayIso()).split('-').map(Number);
  const [birthYear, birthMonth, birthDay] = diver.dn.split('-').map(Number);
  if (!year || !birthYear) return null;
  const birthdayNotYetPassed = month * 100 + day < birthMonth * 100 + birthDay;
  return year - birthYear - (birthdayNotYetPassed ? 1 : 0);
}

/**
 * Âge minimal pour plonger en autonomie à une profondeur (art. A322-73 et A322-89).
 * @param {number} depth
 */
const minAgeForAutonomy = (depth) => (depth <= 20 ? 16 : depth <= 40 ? 17 : 18);

/**
 * Le plongeur peut-il guider une exploration à cette profondeur (annexes III-16b / III-17c) ?
 * 0-6 m : E1 ou GP ; 0-20 m : E2 ou GP ; 0-40 m : E3 ou GP ; au-delà : E4 uniquement.
 * @param {Diver} diver
 * @param {number} depth
 */
function canGuideAt(diver, depth) {
  const { isGuide, teacherLevel } = aptitudes(diver);
  if (depth <= 6) return teacherLevel >= 1 || isGuide;
  if (depth <= 20) return teacherLevel >= 2 || isGuide;
  if (depth <= 40) return teacherLevel >= 3 || isGuide;
  return teacherLevel >= 4;
}

/**
 * Niveau d'enseignant requis pour enseigner à une profondeur (annexes III-16a / III-17b).
 * Au nitrox, E2 minimum.
 * @param {number} depth
 * @param {boolean} [isNitrox]
 * @returns {number} 1 à 4
 */
function requiredTeacherLevel(depth, isNitrox) {
  const byDepth = depth <= 6 ? 1 : depth <= 20 ? 2 : depth <= 40 ? 3 : 4;
  return Math.max(isNitrox ? 2 : 1, byDepth);
}

/* =========================================================================
 * Activités et types de palanquée
 * ========================================================================= */

/** Activité choisie pour chaque participant : exploration ou formation. */
const ACTIVITY_LABELS = { PE: 'Exploration', ENS: 'Formation' };

/** Types de palanquée choisis par le DP. */
const GROUP_TYPE_LABELS = { PE: 'Exploration', ENS: 'Formation' };

/** Nature d'une palanquée (déduite par groupKind), en toutes lettres. */
const GROUP_KIND_LABELS = { PE: 'Exploration encadrée', PA: 'Exploration autonome', BAP: 'Baptême', ENS: 'Formation' };

/** Nature d'une palanquée, en complément du type affiché sur la carte. */
const GROUP_KIND_SHORT_LABELS = { PE: 'encadrée', PA: 'autonome', BAP: 'baptême', ENS: '' };

/**
 * Activités qu'un plongeur peut choisir : tout le monde peut plonger en exploration
 * ou en formation (même sans formation renseignée dans son profil).
 * @param {Diver} _diver
 * @returns {Array<'PE'|'ENS'>}
 */
const activitiesFor = (_diver) => ['PE', 'ENS'];

/**
 * Nature réelle d'une palanquée, qui détermine les règles appliquées :
 *  - avec un débutant : baptême (un enseignant est requis) ;
 *  - sans encadrant, et tous les plongeurs ont une aptitude PA : autonomie ;
 *  - sinon : exploration encadrée (sans guide, elle est non conforme).
 * @param {Group} group
 * @returns {'PE'|'PA'|'BAP'|'ENS'}
 */
function groupKind(group) {
  if (group.t === 'ENS') return 'ENS';
  const members = group.m.map(findDiver).filter(Boolean);
  if (members.some((diver) => diver.niv === 'DEB')) return 'BAP';
  if (!group.g && members.every((diver) => aptitudes(diver).pa > 0)) return 'PA';
  return 'PE';
}

/* =========================================================================
 * Contrôle réglementaire d'une palanquée
 * ========================================================================= */

/**
 * Vérifie une palanquée et renvoie les erreurs (bloquantes) et avertissements, dans l'ordre d'affichage.
 * @param {Group} group
 * @param {Outing} outing
 * @returns {Finding[]}
 */
function checkGroup(group, outing) {
  const findings = [];
  const error = (message) => findings.push({ isBlocking: true, message });
  const warning = (message) => findings.push({ isBlocking: false, message });

  const ctx = {
    kind: groupKind(group),
    depth: +group.pp || 0,
    leader: findDiver(group.g),
    members: group.m.map(findDiver).filter(Boolean),
    oxygen: +group.gaz || 21,
  };
  ctx.isNitrox = ctx.oxygen > 21;

  if (!ctx.members.length) error('Aucun plongeur');
  if (ctx.depth > 60) error('Air et nitrox : 60 m maximum'); // art. A322-76

  if (ctx.kind === 'PE') checkSupervisedExploration(ctx, error);
  if (ctx.kind === 'PA') checkAutonomy(ctx, outing, error, warning);
  if (ctx.kind === 'ENS') checkTraining(ctx, error);
  if (ctx.kind === 'BAP') checkBaptism(ctx, error, warning);
  if (ctx.isNitrox) checkNitrox(ctx, error);

  checkMedicalCertificates(ctx, outing, error, warning);
  checkPlannedDepth(ctx, outing, warning);
  checkOverdue(group, outing, error);
  return findings;
}

/**
 * Effectif : `limit` plongeurs, plus éventuellement un plongeur supplémentaire au moins GP / N4
 * (PN-C au nitrox, sauf en exploration). Pas de plongeur supplémentaire au-delà de 40 m,
 * sauf en exploration au nitrox (annexes III-16 / III-17).
 */
function isHeadcountAllowed(ctx, limit) {
  const { members, depth, isNitrox, kind } = ctx;
  if (members.length <= limit) return true;
  if (members.length > limit + 1) return false;
  if (depth > 40 && !(isNitrox && kind === 'PE')) return false;
  return members.some((d) => aptitudes(d).isGuide && (!isNitrox || kind === 'PE' || d.nx === 'PNC'));
}

/** Message d'erreur d'effectif correspondant à isHeadcountAllowed. */
function headcountMessage(ctx, limit) {
  const { depth, isNitrox, kind } = ctx;
  const who = kind === 'BAP' ? 'baptisé' : kind === 'ENS' ? 'élèves' : 'plongeurs';
  const extra =
    depth > 40 && !(isNitrox && kind === 'PE')
      ? ' (pas de plongeur supplémentaire au-delà de 40 m)'
      : ' + 1 plongeur supplémentaire GP/N4' + (isNitrox && kind !== 'PE' ? ' PN-C' : '');
  return `${limit} ${who} max${extra}`;
}

/** Le plongeur est le 5e d'une palanquée et il est GP : il ne compte pas comme encadré. */
const isExtraGuide = (ctx, diver) => aptitudes(diver).isGuide && ctx.members.length === 5;

/** Exploration encadrée : qualification du guide, effectif, aptitude PE de chaque plongeur. */
function checkSupervisedExploration(ctx, error) {
  const { leader, depth } = ctx;
  if (!leader) {
    // Sans guide, seuls des plongeurs ayant une aptitude PA peuvent plonger (en autonomie).
    for (const diver of ctx.members.filter((d) => !aptitudes(d).pa)) {
      error(`${displayName(diver)} : pas d'aptitude PA, guide ou moniteur requis`);
    }
  } else if (!canGuideAt(leader, depth)) {
    const needed = depth <= 6 ? 'E1 ou GP' : depth <= 20 ? 'E2 ou GP' : depth <= 40 ? 'E3 ou GP' : 'E4 uniquement';
    error(`${displayName(leader)} ne peut pas encadrer à ${depth} m (${needed})`);
  }
  if (!isHeadcountAllowed(ctx, 4)) error(headcountMessage(ctx, 4));
  for (const diver of ctx.members) {
    const { pe } = aptitudes(diver);
    if (pe < depth && !isExtraGuide(ctx, diver)) {
      error(`${displayName(diver)} : PE-${pe}, encadré limité à ${pe} m`);
    }
  }
}

/** Autonomie : 2 à 3 plongeurs, aptitude PA et âge minimal de chacun. */
function checkAutonomy(ctx, outing, error, warning) {
  const { members, depth } = ctx;
  if (members.length === 1) error('Autonomie : 2 plongeurs minimum');
  if (members.length > 3) error('Autonomie : 3 plongeurs maximum'); // annexe III-16b

  for (const diver of members) {
    const { pa } = aptitudes(diver);
    if (pa < depth) {
      const limit = pa ? `PA-${pa}, autonome limité à ${pa} m` : "pas d'aptitude PA";
      error(`${displayName(diver)} : ${limit} (sans guide, la palanquée est autonome)`);
    }
    const age = ageAt(diver, outing.date);
    const minAge = minAgeForAutonomy(depth);
    if (age == null) {
      warning(`${displayName(diver)} : date de naissance inconnue (âge minimal en autonomie)`);
    } else if (age < minAge) {
      const required = minAge === 18 ? 'majeur' : `${minAge} ans`;
      error(`${displayName(diver)} : ${age} ans, ${required} minimum en autonomie à ${depth} m`); // art. A322-73
    }
  }
}

/** Formation : niveau de l'enseignant, effectif, profondeur permise par la formation de chaque élève. */
function checkTraining(ctx, error) {
  const { leader, depth, isNitrox } = ctx;
  const required = requiredTeacherLevel(depth, isNitrox);
  if (!leader) {
    error('Enseignant requis');
  } else {
    const level = aptitudes(leader).teacherLevel;
    if (level < required) {
      const actual = level ? `il est E${level}` : 'pas enseignant';
      error(`${displayName(leader)} : E${required}${isNitrox ? ' + PN-C' : ''} requis à ${depth} m (${actual})`);
    }
  }
  if (!isHeadcountAllowed(ctx, 4)) error(headcountMessage(ctx, 4));
  for (const diver of ctx.members) {
    const { pe } = aptitudes(diver);
    const limit = Math.max(pe, TRAINING_DEPTH[diver.form] || 0);
    if (limit < depth && !isExtraGuide(ctx, diver)) {
      error(`${displayName(diver)} : limité à ${limit} m (${diver.form ? 'formation ' + diver.form : 'PE-' + pe})`);
    }
  }
}

/** Baptême : un baptisé par enseignant E1 (E2 + PN-C au nitrox), 6 m maximum. */
function checkBaptism(ctx, error, warning) {
  const { leader, isNitrox, depth } = ctx;
  if (!leader) {
    error('Baptême : enseignant requis (Initiateur minimum)');
  } else if (aptitudes(leader).teacherLevel < (isNitrox ? 2 : 1)) {
    error(`${displayName(leader)} : ${isNitrox ? 'E2 + PN-C' : 'E1 minimum'} pour un baptême`);
  }
  if (!isHeadcountAllowed(ctx, 1)) error(headcountMessage(ctx, 1));
  for (const diver of ctx.members) {
    if (!aptitudes(diver).isGuide && diver.niv !== 'DEB') warning(`${displayName(diver)} n'est pas débutant`);
  }
  if (depth > 6) error('Baptême : 6 m maximum');
}

/**
 * Nitrox (art. A322-92, A322-95, annexes III-17) : profondeur max pour la PpO₂ maximale (1,6 bar, ou moins
 * si le DP l'a choisi dans les paramètres), encadrant PN-C, aptitude nitrox des plongeurs (les élèves
 * et baptisés en sont dispensés).
 */
function checkNitrox(ctx, error) {
  const { oxygen, depth, leader, kind } = ctx;
  const ppo2 = maxOxygenPressure();
  const maxDepth = maxNitroxDepth(oxygen, ppo2);
  if (depth > maxDepth) error(`Nitrox ${oxygen} % : ${maxDepth} m max (PpO₂ ${formatPressure(ppo2)} bar)`); // art. A322-92
  if (leader && leader.nx !== 'PNC') error(`${displayName(leader)} : PN-C requis pour encadrer au nitrox`);

  for (const diver of ctx.members) {
    const isExempt = (kind === 'ENS' || kind === 'BAP') && !aptitudes(diver).isGuide;
    if (isExempt) continue;
    const isQualified = diver.nx === 'PNC' || (diver.nx === 'PN' && oxygen <= 40);
    if (!isQualified) {
      error(`${displayName(diver)} : ${diver.nx === 'PN' ? "PN limité à 40 % d'O₂" : "pas d'aptitude nitrox"}`);
    }
  }
}

/** Certificat médical (CACI) de chaque plongeur ; pour un baptême, seul l'enseignant est concerné. */
function checkMedicalCertificates(ctx, outing, error, warning) {
  const everyone = [ctx.leader, ...ctx.members].filter(Boolean);
  for (const diver of everyone) {
    if (ctx.kind === 'BAP' && diver !== ctx.leader) continue;
    if (!diver.caci) warning(`${displayName(diver)} : CACI non renseigné`);
    else if (outing.date && diver.caci < outing.date) error(`${displayName(diver)} : CACI expiré`);
  }
}

/** Profondeur prévue renseignée et compatible avec le site. */
function checkPlannedDepth(ctx, outing, warning) {
  if (!ctx.depth) warning('Profondeur prévue non renseignée');
  else if (ctx.depth > (+outing.prof || 99)) warning(`Dépasse la profondeur max du site (${outing.prof} m)`);
}

/**
 * Palanquée immergée dont l'heure de sortie prévue est dépassée de plus du délai choisi par le DP
 * (5 minutes par défaut ; le jour même). Rien si le DP a désactivé l'alerte.
 */
function checkOverdue(group, outing, error) {
  const delay = overdueDelay();
  if (delay === OVERDUE_ALERT_OFF) return;
  if (!group.hi || group.hs || !group.dp || outing.date !== todayIso()) return;
  const [hours, minutes] = group.hi.split(':');
  const now = new Date();
  const lateBy = now.getHours() * 60 + now.getMinutes() - (+hours * 60 + +minutes + +group.dp);
  if (lateBy > delay) error(`Sortie prévue dépassée de ${lateBy} min !`);
}

/* =========================================================================
 * Contrôle de la plongée (directeur de plongée, participants)
 * ========================================================================= */

/**
 * Vérifie le directeur de plongée (art. A322-72, annexe III-15a) et signale les participants non placés.
 * @param {Outing} outing
 * @returns {Finding[]}
 */
function checkOuting(outing) {
  const findings = [];
  const error = (message) => findings.push({ isBlocking: true, message });
  const director = findDiver(outing.dp);

  if (!director) {
    error('Aucun directeur de plongée');
  } else {
    const { teacherLevel } = aptitudes(director);
    if (!outing.parts[director.id]) error(`DP ${displayName(director)} absent de la liste des participants`);
    if (!(director.niv === 'N5' || teacherLevel >= 3)) error('DP : N5, MF1 ou MF2 requis'); // annexe III-15a

    const hasTeaching = outing.pals.some((group) => ['ENS', 'BAP'].includes(groupKind(group)));
    if (hasTeaching && teacherLevel < 3) error('Enseignement / baptême : DP MF1 minimum'); // annexe III-15a

    const hasNitrox = outing.pals.some((group) => +group.gaz > 21);
    if (hasNitrox && director.nx !== 'PNC') error('Plongée nitrox : DP PN-C requis'); // art. A322-72
  }

  const unplaced = unplacedParticipants(outing).length;
  if (unplaced) findings.push({ isBlocking: false, message: `${unplaced} participant(s) non affecté(s)` });
  return findings;
}

/**
 * Participants présents qui ne sont dans aucune palanquée (le DP resté en surface n'en fait pas partie).
 * @param {Outing} outing
 * @returns {string[]} identifiants
 */
function unplacedParticipants(outing) {
  const placed = new Set(outing.pals.flatMap((group) => [group.g, ...group.m]));
  return Object.keys(outing.parts).filter(
    (id) => findDiver(id) && !(outing.dpS && id === outing.dp) && !placed.has(id),
  );
}
