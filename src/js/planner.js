// @ts-check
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
 * CACI valide à la date de la sortie (un CACI non renseigné n'est qu'un avertissement ;
 * les baptisés n'en ont pas besoin).
 */
const hasValidCertificate = (diver, date) => diver.niv === 'DEB' || !diver.caci || !date || diver.caci >= date;

/** La palanquée n'a aucun point bloquant. */
const isLegal = (group, outing) => !checkGroup(group, outing).some((finding) => finding.isBlocking);

/** La palanquée est à l'eau ou déjà ressortie : sa composition ne change plus automatiquement. */
const hasStarted = (group) => !!(group.hi || group.hs);

/** Participants présents à placer (le DP resté en surface n'est dans aucune palanquée). */
const placeableParticipants = (outing) =>
  Object.keys(outing.parts)
    .filter((id) => findDiver(id) && !(outing.dpS && id === outing.dp))
    .map(findDiver);

/**
 * Une formation a du sens si chaque élève y descend au moins aussi profond qu'il le peut déjà
 * en exploration encadrée, dans la limite du site et de 40 m (au-delà, seul un E4 enseigne ; un E3
 * forme alors jusqu'à 40 m) : pas de formation N3 à 6 m avec un Initiateur.
 * @param {Group} group palanquée de formation
 * @param {Outing} outing
 */
function isUsefulTraining(group, outing) {
  const depth = reachableDepth(group, outing);
  const siteDepth = Math.min(+outing.prof || 60, 60);
  return group.m.every((id) => depth >= Math.min(siteDepth, 40, aptitudes(findDiver(id)).pe));
}

/**
 * Propose des palanquées pour tous les participants présents (remplace les palanquées existantes).
 * Seules des palanquées conformes sont proposées : un plongeur qui ne peut pas être placé légalement
 * (CACI expiré, pas assez d'encadrants ou d'enseignants) reste « À placer ».
 * @param {Outing} outing
 * @returns {Group[]}
 */
function generateGroups(outing) {
  return planGroups(outing, placeableParticipants(outing));
}

/**
 * Place les participants qui ne sont encore dans aucune palanquée (ex. : le DP compose à la main les
 * palanquées qui lui tiennent à cœur, ou retire un plongeur, puis complète avec les autres plongeurs).
 * Les palanquées existantes sont gardées ; un plongeur restant peut y être ajouté si elle n'est pas encore
 * partie, a de la place et reste conforme (voir joinExistingGroup), sinon de nouvelles palanquées sont créées.
 * @param {Outing} outing non modifiée
 * @returns {Group[]} palanquées existantes (éventuellement complétées) suivies des nouvelles
 */
function completeGroups(outing) {
  const existing = JSON.parse(JSON.stringify(outing.pals));
  const placed = new Set(existing.flatMap((group) => [group.g, ...group.m]));
  const remaining = placeableParticipants(outing).filter((diver) => !placed.has(diver.id));
  const notStarted = existing.filter((group) => !hasStarted(group));
  return [...existing, ...planGroups(outing, remaining, notStarted)];
}

/**
 * Compose des palanquées conformes avec les plongeurs donnés.
 *
 * Étapes :
 *  1. Formation : élèves groupés par formation visée (4 max). Les formations les plus exigeantes sont
 *     servies d'abord, chacune par l'enseignant le moins qualifié qui convient ; au-delà de 40 m il faut
 *     un E4, à défaut un E3 forme jusqu'à 40 m. Un enseignant n'est jamais affecté à une formation qui
 *     n'aurait pas de sens (élève moins profond qu'en exploration). Sans enseignant, les élèves rejoignent
 *     une autre formation qui a de la place, sinon restent à placer.
 *  2. Baptêmes : chaque débutant inscrit en exploration avec un enseignant, en priorité un enseignant
 *     venu enseigner (sinon, à placer).
 *  3. Exploration : sont guidés ceux qui iraient moins profond en autonomie qu'encadrés
 *     (4 par guide, les meilleurs guides sur les palanquées les plus profondes) ; les autres plongent
 *     en autonomie par 2 ou 3. S'il manque des guides, ceux qui ont une aptitude PA plongent en autonomie
 *     (moins profond) ; ceux qui n'en ont pas restent à placer.
 *  4. Chaque palanquée reçoit la profondeur atteignable et la durée de référence de la sortie.
 *  5. Une palanquée encore non conforme perd les plongeurs qui la rendent illégale (ou est dissoute).
 *  6. Les plongeurs restants rejoignent, si possible, une palanquée où ils ne changent ni la nature
 *     ni la profondeur et qui reste conforme.
 *
 * @param {Outing} outing
 * @param {Diver[]} divers plongeurs à placer
 * @param {Group[]} [existingGroups] palanquées déjà faites (Compléter), que les plongeurs restants
 *   peuvent rejoindre (modifiées sur place)
 * @returns {Group[]} nouvelles palanquées
 */
function planGroups(outing, divers, existingGroups = []) {
  const siteDepth = Math.min(+outing.prof || 60, 60);
  const groups = [];
  /** Plongeurs qui n'ont pas (encore) de place dans une palanquée conforme. */
  const leftovers = [];

  /** Classement des encadrants : le niveau d'enseignant prime, puis la qualification de guide. */
  const supervisionScore = (diver) => aptitudes(diver).teacherLevel * 10 + Number(aptitudes(diver).isGuide);
  const isAvailableTeacher = (diver) => aptitudes(diver).teacherLevel && !diver.form;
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

  // Un CACI expiré interdit de plonger : ces plongeurs restent à placer.
  const eligible = divers.filter((diver) => hasValidCertificate(diver, outing.date));
  leftovers.push(...divers.filter((diver) => !eligible.includes(diver)));

  const trainees = eligible.filter((diver) => outing.parts[diver.id] === 'ENS');
  const teachers = trainees.filter(isAvailableTeacher);
  const explorers = eligible.filter((diver) => outing.parts[diver.id] === 'PE');

  // 1. Formation : élèves groupés par formation visée (4 max par enseignant) ; ceux dont la formation
  //    n'est pas renseignée, par niveau (pas de débutant avec un N2).
  const studentsByTraining = new Map();
  for (const student of trainees.filter((d) => !isAvailableTeacher(d))) {
    const training = student.form || `niveau ${student.niv}`;
    if (!studentsByTraining.has(training)) studentsByTraining.set(training, []);
    studentsByTraining.get(training).push(student);
  }
  const batches = [...studentsByTraining].flatMap(([training, students]) =>
    splitEvenly(students, 4).map((members) => ({
      members,
      targetDepth: Math.min(siteDepth, TRAINING_DEPTH[training] || Math.min(...members.map((d) => aptitudes(d).pe))),
    })),
  );
  // Les formations qui exigent les enseignants les plus qualifiés d'abord, pour qu'ils leur restent.
  batches.sort((a, b) => requiredTeacherLevel(b.targetDepth) - requiredTeacherLevel(a.targetDepth));

  for (const { members, targetDepth } of batches) {
    const pools = [teachers, explorers];
    const isSufficient = (d) => aptitudes(d).teacherLevel >= requiredTeacherLevel(targetDepth);
    const isUseful = (d) => aptitudes(d).teacherLevel && isUsefulTraining(newGroup('ENS', d, members, targetDepth), outing);
    // L'enseignant le moins qualifié qui suffit ; à défaut, le moins qualifié qui garde du sens à la formation.
    const teacher = takeSupervisor(pools, isSufficient) || takeSupervisor(pools, isUseful);
    if (teacher) {
      groups.push(newGroup('ENS', teacher, members, targetDepth));
      continue;
    }
    // Pas d'enseignant : les élèves rejoignent une autre formation qui a de la place et garde du sens pour tous.
    const memberIds = members.map((d) => d.id);
    const host = groups.find(
      (group) => group.t === 'ENS' && group.m.length + members.length <= 4 && isUsefulTraining({ ...group, m: [...group.m, ...memberIds] }, outing),
    );
    if (host) host.m.push(...memberIds);
    else leftovers.push(...members);
  }

  // 2. Baptêmes : un débutant par enseignant, en priorité ceux venus enseigner
  //    (les plongeurs inscrits en exploration peuvent servir de guides).
  for (const beginner of explorers.filter((d) => d.niv === 'DEB')) {
    explorers.splice(explorers.indexOf(beginner), 1);
    const teacher = takeSupervisor([teachers, explorers], (d) => aptitudes(d).teacherLevel);
    if (teacher) groups.push(newGroup('PE', teacher, [beginner], Math.min(6, siteDepth)));
    else leftovers.push(beginner);
  }

  // Les enseignants non utilisés plongent en exploration.
  explorers.push(...teachers);

  // 3. Exploration : guidés (ceux qui iraient moins profond en autonomie) et autonomes.
  const needGuide = explorers
    .filter((d) => !canSupervise(d) && autonomousDepth(d) < Math.min(siteDepth, aptitudes(d).pe))
    .sort((a, b) => aptitudes(a).pe - aptitudes(b).pe);
  // Guides : ceux qui guident le plus profond (dans la limite du site) d'abord ; à égalité, les moins
  // qualifiés en enseignement (un Initiateur ne guide qu'à 6 m : un GP passe avant lui).
  const guidingDepth = (d) => Math.min(siteDepth, maxGuidingDepth(d));
  const supervisors = explorers
    .filter((d) => !needGuide.includes(d) && canSupervise(d))
    .sort((a, b) => guidingDepth(b) - guidingDepth(a) || aptitudes(a).teacherLevel - aptitudes(b).teacherLevel);

  // Pas assez de guides : ceux qui ont une aptitude PA plongent en autonomie (moins profond)
  // plutôt que de rester à quai, en commençant par les plus autonomes (retirés de needGuide, ils
  // font partie des autonomes ci-dessous).
  while (Math.ceil(needGuide.length / 4) > supervisors.length) {
    const mostAutonomous = needGuide.filter((d) => autonomousDepth(d) > 0).sort((a, b) => autonomousDepth(b) - autonomousDepth(a))[0];
    if (!mostAutonomous) break;
    needGuide.splice(needGuide.indexOf(mostAutonomous), 1);
  }

  const guideCount = Math.min(Math.ceil(needGuide.length / 4), supervisors.length);
  const guides = supervisors.slice(0, guideCount);
  const guided = needGuide.slice(0, guideCount * 4);
  leftovers.push(...needGuide.slice(guideCount * 4)); // toujours pas de guide pour eux

  const autonomous = explorers.filter((d) => !needGuide.includes(d) && !guides.includes(d)).sort(
    (a, b) => autonomousDepth(b) - autonomousDepth(a),
  );

  // Une palanquée par guide, les plus profondes pour les meilleurs guides.
  splitInto(guided, guideCount)
    .map((members) => ({ members, depth: Math.min(siteDepth, ...members.map((d) => aptitudes(d).pe)) }))
    .sort((a, b) => b.depth - a.depth)
    .forEach((team, index) => groups.push(newGroup('PE', guides[index], team.members, team.depth)));

  // Autonomes par 3, ou par 2 quand il en reste 4 ou 2 ; un autonome seul est placé à l'étape 6.
  for (let remaining = autonomous.length, start = 0; remaining > 0; ) {
    const size = remaining === 4 || remaining === 2 || remaining === 1 ? Math.min(2, remaining) : 3;
    const members = autonomous.slice(start, start + size);
    start += size;
    remaining -= size;
    if (members.length === 1) leftovers.push(members[0]);
    else groups.push(newGroup('PE', null, members, Math.min(siteDepth, ...members.map(autonomousDepth))));
  }

  // 4. Profondeur atteignable et durée de référence.
  for (const group of groups) {
    group.pp = reachableDepth(group, outing);
    group.dp = +outing.duree || 45;
  }

  // 5. et 6.
  const legalGroups = groups.filter((group) => makeLegal(group, outing, leftovers));
  for (const diver of leftovers) {
    // Un élève rejoint une formation comme élève ; les autres une exploration ; un enseignant peut aussi
    // redevenir le moniteur d'une formation qui n'en a plus.
    const isStudent = outing.parts[diver.id] === 'ENS' && !isAvailableTeacher(diver);
    /** @type {{asLeader: Array<'PE'|'ENS'>, asMember: Array<'PE'|'ENS'>}} */
    const roles = isStudent
      ? { asLeader: [], asMember: ['ENS'] }
      : { asLeader: aptitudes(diver).teacherLevel ? ['ENS', 'PE'] : ['PE'], asMember: ['PE'] };
    joinExistingGroup(diver, roles, [...legalGroups, ...existingGroups], outing);
  }
  return legalGroups;
}

/**
 * Rend une palanquée conforme en retirant, un par un, les plongeurs qui la rendent illégale
 * (ils sont ajoutés à `leftovers`). Si ce n'est pas possible, la palanquée est dissoute.
 * @param {Group} group modifiée sur place
 * @param {Outing} outing
 * @param {Diver[]} leftovers reçoit les plongeurs retirés
 * @returns {boolean} false si la palanquée est dissoute
 */
function makeLegal(group, outing, leftovers) {
  while (!isLegal(group, outing)) {
    const removable = group.m.find((id) => {
      const without = { ...group, m: group.m.filter((other) => other !== id) };
      without.pp = reachableDepth(without, outing);
      return without.m.length && isLegal(without, outing);
    });
    if (!removable) {
      leftovers.push(...[group.g, ...group.m].filter(Boolean).map(findDiver));
      return false;
    }
    group.m = group.m.filter((id) => id !== removable);
    group.pp = reachableDepth(group, outing);
    leftovers.push(findDiver(removable));
  }
  return true;
}

/**
 * Place un plongeur restant dans une palanquée existante :
 *  1. comme encadrant d'une palanquée non conforme faute d'encadrant, s'il la rend conforme ;
 *  2. sinon comme plongeur, dans la plus petite palanquée où il ne change ni la nature (encadrée,
 *     autonome, formation…) ni la profondeur prévue, et qui reste conforme ;
 *     une palanquée réduite à son encadrant prend la nature et la profondeur que lui donne le plongeur
 *     (ex. un débutant rejoint l'enseignant d'un baptême).
 * @param {Diver} diver
 * @param {{asLeader: Array<'PE'|'ENS'>, asMember: Array<'PE'|'ENS'>}} roles types de palanquée
 *   (exploration, formation) où il peut être encadrant, et ceux où il peut être plongeur ou élève
 * @param {Group[]} groups palanquées candidates (modifiées sur place)
 * @param {Outing} outing
 * @returns {boolean} true si le plongeur a été placé
 */
function joinExistingGroup(diver, roles, groups, outing) {
  const bySize = (a, b) => a.m.length - b.m.length;

  // 1. Encadrant manquant.
  for (const group of groups.filter((g) => roles.asLeader.includes(g.t) && !g.g && !isLegal(g, outing))) {
    const withLeader = { ...group, g: diver.id };
    if (reachableDepth(withLeader, outing) >= +group.pp && isLegal(withLeader, outing)) {
      group.g = diver.id;
      return true;
    }
  }

  // 2. Plongeur supplémentaire.
  for (const group of groups.filter((g) => roles.asMember.includes(g.t)).sort(bySize)) {
    const isLeaderOnly = group.m.length === 0;
    if (groupKind(group) === 'BAP' && !isLeaderOnly) continue; // un baptisé par enseignant
    const withDiver = { ...group, m: [...group.m, diver.id] };
    if (group.t === 'ENS' && !isUsefulTraining(withDiver, outing)) continue; // formation qui perdrait son sens
    const depth = reachableDepth(withDiver, outing);
    if (isLeaderOnly) withDiver.pp = depth;
    const keepsKindAndDepth = isLeaderOnly || (groupKind(withDiver) === groupKind(group) && depth >= +group.pp);
    if (keepsKindAndDepth && isLegal(withDiver, outing)) {
      group.m.push(diver.id);
      group.pp = withDiver.pp;
      return true;
    }
  }
  return false;
}
