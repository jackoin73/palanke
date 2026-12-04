/**
 * Palanké — constitution automatique des palanquées.
 *
 * Dépend de js/rules.js (aptitudes, règles) et de `findDiver`, `newId` (js/state.js, js/utils.js).
 * Toutes les fonctions sont pures vis-à-vis de l'interface : elles renvoient des palanquées,
 * c'est l'appelant qui les enregistre.
 */

/* =========================================================================
 * Outils de découpage
 * ========================================================================= */

/**
 * Découpe une liste en groupes de taille au plus `maxSize`, aussi égaux que possible.
 * Ex. 9 éléments, max 4 → 3 + 3 + 3 (et non 4 + 4 + 1).
 * @template T
 * @param {T[]} items
 * @param {number} maxSize
 * @returns {T[][]}
 */
function splitEvenly(items, maxSize) {
  const groupCount = Math.ceil(items.length / maxSize);
  const groups = [];
  let start = 0;
  for (let index = 0; index < groupCount; index++) {
    const size = Math.ceil((items.length - start) / (groupCount - index));
    groups.push(items.slice(start, start + size));
    start += size;
  }
  return groups;
}

/**
 * Découpe une liste en exactement `count` groupes consécutifs de tailles voisines.
 * @template T
 * @param {T[]} items
 * @param {number} count
 * @returns {T[][]}
 */
function splitInto(items, count) {
  return Array.from({ length: count }, (_, index) =>
    items.slice(Math.floor((index * items.length) / count), Math.floor(((index + 1) * items.length) / count)),
  );
}

/* =========================================================================
 * Palanquées et profondeurs atteignables
 * ========================================================================= */

/**
 * Crée une palanquée vide de paramètres réalisés.
 * @param {'PE'|'ENS'} type
 * @param {?Diver} leader  guide, moniteur ou enseignant (null / undefined : aucun)
 * @param {Diver[]} members
 * @param {number} depth   profondeur prévue (m)
 * @param {number} [duration=45] durée prévue (min)
 * @returns {Group}
 */
function newGroup(type, leader, members, depth, duration = 45) {
  return {
    id: newId(),
    t: type,
    g: leader ? leader.id : null,
    m: members.map((diver) => diver.id),
    pp: depth,
    dp: duration,
    gaz: 21,
    hi: '',
    hs: '',
    pr: '',
    dr: '',
    pl: '',
    der: false,
  };
}

/** Profondeur max à laquelle ce plongeur peut guider une exploration (annexe III-16b). */
function maxGuidingDepth(diver) {
  const { isGuide, teacherLevel } = aptitudes(diver);
  if (teacherLevel >= 4) return 60;
  if (teacherLevel >= 3 || isGuide) return 40;
  if (teacherLevel >= 2) return 20;
  return 6;
}

/** Profondeur max à laquelle ce plongeur peut enseigner (annexe III-16a) : E1 6 m, E2 20 m, E3 40 m, E4 60 m. */
const maxTeachingDepth = (diver) => [0, 6, 20, 40, 60][aptitudes(diver).teacherLevel];

/**
 * Profondeur max en autonomie : aptitude PA, limitée par l'âge (art. A322-73).
 * @param {Diver} diver
 * @param {string} date date de la plongée
 */
function maxAutonomousDepth(diver, date) {
  const age = ageAt(diver, date);
  const byAge = age == null || age >= 18 ? 60 : age >= 17 ? 40 : 20;
  return Math.min(aptitudes(diver).pa, byAge);
}

/**
 * Profondeur la plus proche de celle du site que les prérogatives de la palanquée permettent d'atteindre :
 * baptême 6 m ; autonomie : aptitude et âge de chacun ; formation : enseignant et formation des élèves ;
 * exploration encadrée : guide et aptitude PE de chacun.
 * @param {Group} group
 * @param {Outing} outing
 * @returns {number}
 */
function reachableDepth(group, outing) {
  const siteDepth = Math.min(+outing.prof || 60, 60);
  const kind = groupKind(group);
  const leader = findDiver(group.g);
  const members = group.m.map(findDiver).filter(Boolean);

  if (kind === 'BAP') return Math.min(6, siteDepth);
  if (kind === 'PA') return Math.min(siteDepth, ...members.map((d) => maxAutonomousDepth(d, outing.date)));
  if (kind === 'ENS') {
    const studentDepths = members.map((d) => Math.max(aptitudes(d).pe, TRAINING_DEPTH[d.form] || 0));
    return Math.min(siteDepth, leader ? maxTeachingDepth(leader) : siteDepth, ...studentDepths);
  }
  return Math.min(siteDepth, leader ? maxGuidingDepth(leader) : siteDepth, ...members.map((d) => aptitudes(d).pe));
}

/* =========================================================================
 * Génération automatique
 * ========================================================================= */

/**
 * Propose des palanquées pour tous les participants présents (sauf le DP resté en surface).
 *
 * Étapes :
 *  1. Formation : élèves groupés par formation visée (4 max), avec l'enseignant le moins qualifié
 *     qui convient ; au-delà de 40 m il faut un E4, à défaut un E3 forme jusqu'à 40 m.
 *  2. Baptêmes : chaque débutant inscrit en exploration avec un enseignant.
 *  3. Exploration : sont guidés ceux qui iraient moins profond en autonomie qu'encadrés
 *     (4 par guide, les meilleurs guides sur les palanquées les plus profondes) ;
 *     les autres plongent en autonomie par 2 ou 3.
 *  4. Chaque palanquée reçoit la profondeur atteignable et la durée de référence de la sortie.
 *
 * @param {Outing} outing
 * @returns {Group[]}
 */
function generateGroups(outing) {
  const siteDepth = Math.min(+outing.prof || 60, 60);
  const groups = [];

  /** Participants inscrits à une activité, hors DP resté en surface. */
  const participants = (activity) =>
    Object.keys(outing.parts)
      .filter((id) => outing.parts[id] === activity && findDiver(id) && !(outing.dpS && id === outing.dp))
      .map(findDiver);

  /** Classement des encadrants : le niveau d'enseignant prime, puis la qualification de guide. */
  const supervisionScore = (diver) => aptitudes(diver).teacherLevel * 10 + aptitudes(diver).isGuide;
  const isAvailableTeacher = (diver) => aptitudes(diver).teacherLevel && !diver.form && !diver.fnx;
  const canSupervise = (diver) => aptitudes(diver).isGuide || aptitudes(diver).teacherLevel;
  const autonomousDepth = (diver) => maxAutonomousDepth(diver, outing.date);

  /**
   * Retire et renvoie un encadrant qui satisfait `condition`, en cherchant dans les réserves dans l'ordre :
   * le moins qualifié qui convient (ou le plus qualifié si `preferBest`).
   */
  function takeSupervisor(pools, condition, preferBest) {
    for (const pool of pools) {
      const byScore = (a, b) => (preferBest ? supervisionScore(b) - supervisionScore(a) : supervisionScore(a) - supervisionScore(b));
      const chosen = pool.filter(condition).sort(byScore)[0];
      if (chosen) {
        pool.splice(pool.indexOf(chosen), 1);
        return chosen;
      }
    }
  }

  const trainees = participants('ENS');
  const teachers = trainees.filter(isAvailableTeacher);
  const explorers = participants('PE');

  // 1. Formation, élèves groupés par formation visée (dans l'ordre d'apparition).
  const studentsByTraining = new Map();
  for (const student of trainees.filter((d) => !isAvailableTeacher(d))) {
    const training = student.form || (student.fnx ? 'NX' : '');
    if (!studentsByTraining.has(training)) studentsByTraining.set(training, []);
    studentsByTraining.get(training).push(student);
  }
  for (const [training, students] of studentsByTraining) {
    for (const members of splitEvenly(students, 4)) {
      const targetDepth = Math.min(siteDepth, TRAINING_DEPTH[training] || Math.min(...members.map((d) => aptitudes(d).pe)));
      const pools = [teachers, explorers];
      const teacher =
        takeSupervisor(pools, (d) => aptitudes(d).teacherLevel >= requiredTeacherLevel(targetDepth)) ||
        takeSupervisor(pools, (d) => aptitudes(d).teacherLevel, true);
      groups.push(newGroup('ENS', teacher, members, targetDepth));
    }
  }

  // 2. Baptêmes : un débutant par enseignant.
  for (const beginner of explorers.filter((d) => d.niv === 'DEB')) {
    explorers.splice(explorers.indexOf(beginner), 1);
    const teacher = takeSupervisor([explorers, teachers], (d) => aptitudes(d).teacherLevel);
    groups.push(newGroup('PE', teacher, [beginner], Math.min(6, siteDepth)));
  }

  // Les enseignants non utilisés plongent en exploration.
  explorers.push(...teachers);

  // 3. Exploration : guidés (ceux qui iraient moins profond en autonomie) et autonomes.
  const needGuide = explorers
    .filter((d) => !canSupervise(d) && autonomousDepth(d) < Math.min(siteDepth, aptitudes(d).pe))
    .sort((a, b) => aptitudes(a).pe - aptitudes(b).pe);
  const guideCount = Math.ceil(needGuide.length / 4);
  const guides = explorers
    .filter((d) => !needGuide.includes(d) && canSupervise(d))
    .sort((a, b) => supervisionScore(b) - supervisionScore(a))
    .slice(0, guideCount);
  let autonomous = explorers
    .filter((d) => !needGuide.includes(d) && !guides.includes(d))
    .sort((a, b) => autonomousDepth(b) - autonomousDepth(a));

  // Assez de guides : autant de palanquées que de guides ; sinon des palanquées de 4 (certaines sans guide).
  const guidedTeams = (guides.length === guideCount ? splitInto(needGuide, guideCount) : splitEvenly(needGuide, 4))
    .map((members) => ({ members, depth: Math.min(siteDepth, ...members.map((d) => aptitudes(d).pe)) }))
    .sort((a, b) => b.depth - a.depth);
  guidedTeams.forEach((team, index) => groups.push(newGroup('PE', guides[index], team.members, team.depth)));

  // Un autonome isolé rejoint une palanquée guidée qui a de la place (hors baptême).
  if (autonomous.length === 1) {
    const roomy = groups.find(
      (group) => group.t === 'PE' && group.g && group.m.length < 4 && !group.m.some((id) => findDiver(id).niv === 'DEB'),
    );
    if (roomy) {
      roomy.m.push(autonomous[0].id);
      autonomous = [];
    }
  }

  // Autonomes par 3, ou par 2 quand il en reste 4, 2 ou 1.
  for (let remaining = autonomous.length, start = 0; remaining > 0; ) {
    const size = remaining === 4 || remaining === 2 || remaining === 1 ? Math.min(2, remaining) : 3;
    const members = autonomous.slice(start, start + size);
    start += size;
    remaining -= size;
    groups.push(newGroup('PE', null, members, Math.min(siteDepth, ...members.map(autonomousDepth))));
  }

  // 4. Profondeur atteignable et durée de référence.
  for (const group of groups) {
    group.pp = reachableDepth(group, outing);
    group.dp = +outing.duree || 45;
  }
  return groups;
}
