// @ts-check
/**
 * Palanké — fichiers : sauvegarde complète, restauration, données d'exemple et partage d'une sortie.
 *
 * Deux sortes de fichiers JSON :
 *  - sauvegarde complète : tout l'état de l'appli ({club, divers, sorties, cur}) ; la restaurer remplace tout ;
 *  - sortie partagée : une sortie, ses palanquées et les plongeurs concernés (voir buildSharedOuting) ;
 *    l'importer ajoute la sortie sans toucher au reste.
 * Un seul champ fichier (#import-file, dans index.html) sert aux deux : le contenu indique de quoi il s'agit.
 */

/** Marque d'un fichier de sortie partagée (champ `palanke`). */
const SHARED_OUTING_TYPE = 'sortie';

/**
 * Télécharge un fichier.
 * @param {Blob} file
 * @param {string} fileName
 */
function downloadFile(file, fileName) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = fileName;
  link.click();
  // Adresse temporaire du fichier libérée une fois le téléchargement lancé.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Télécharge un objet JSON sous le nom donné. */
function downloadJson(data, fileName) {
  downloadFile(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), fileName);
}

/**
 * Donne un fichier à l'utilisateur : sur écran tactile, menu de partage du système (messagerie, mail,
 * impression, Fichiers…) si le navigateur sait partager un fichier ; sinon (ou si le partage échoue)
 * téléchargement.
 * @param {File} file
 * @param {string} title titre proposé au partage
 */
async function shareOrDownloadFile(file, title) {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return; // partage annulé par l'utilisateur
    }
  }
  downloadFile(file, file.name);
}

/* =========================================================================
 * Sauvegarde complète
 * ========================================================================= */

/** Télécharge toutes les données dans un fichier palanke-AAAA-MM-JJ.json. */
function exportBackup() {
  downloadJson(state, `palanke-${todayIso()}.json`);
}

/**
 * Charge le fichier d'exemple livré avec l'appli (29 plongeurs et une sortie). Proposé quand le fichier des
 * plongeurs est vide : s'il reste des sorties, elles ne sont remplacées qu'après confirmation. Les paramètres
 * et les sites favoris du DP sont gardés.
 */
async function loadDemoData() {
  const outingCount = state.sorties.length;
  const question = `Remplacer les ${outingCount} sortie(s) enregistrée(s) par les données d'exemple ?`;
  if (outingCount && !(await askConfirmation(question, 'Remplacer'))) return;
  try {
    const data = await (await fetch('examples/plongeurs-exemple.json')).json();
    replaceState({ ...data, reglages: state.reglages, sites: state.sites });
    render();
  } catch {
    showMessage("Fichier d'exemple introuvable : utilisez « Restaurer ».");
  }
}

/**
 * Lit un fichier choisi par l'utilisateur : sortie partagée (ajoutée) ou sauvegarde complète
 * (remplace toutes les données, après confirmation).
 * @param {File} file
 */
function importFile(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    // Le contenu est vérifié et nettoyé avant tout usage (voir js/data.js) : le fichier peut venir de n'importe qui.
    let data;
    let isSharedOuting;
    try {
      const raw = JSON.parse(/** @type {string} */ (reader.result));
      isSharedOuting = raw?.palanke === SHARED_OUTING_TYPE;
      data = isSharedOuting ? cleanSharedOuting(raw) : cleanAppState(raw);
    } catch {
      showMessage("Ce fichier n'est pas une sauvegarde Palanké.");
      return;
    }
    if (isSharedOuting) {
      await importSharedOuting(data);
      return;
    }
    if (await askConfirmation('Remplacer toutes les données (plongeurs et sorties) par celles de ce fichier ?', 'Remplacer')) {
      replaceState(data);
      currentScreen = 'sortie';
      render();
    }
  };
  reader.readAsText(file);
}

/* =========================================================================
 * Partage d'une sortie
 * ========================================================================= */

/**
 * Fichier de partage d'une sortie : la sortie (participants, palanquées) et les plongeurs concernés.
 * Les numéros de téléphone ne sont pas partagés ; la date de naissance et le CACI le sont
 * (nécessaires aux contrôles réglementaires).
 * @param {Outing} outing
 * @param {Diver[]} divers fichier des plongeurs
 * @param {string} club
 */
function buildSharedOuting(outing, divers, club) {
  const involved = new Set([...Object.keys(outing.parts), outing.dp].filter(Boolean));
  return {
    palanke: SHARED_OUTING_TYPE,
    version: 1,
    club,
    sortie: deepCopy(outing),
    divers: divers.filter((diver) => involved.has(diver.id)).map(({ tel, ...diver }) => deepCopy(diver)),
  };
}

/** Nom complet simplifié (sans accents, majuscules ni espaces superflus), pour reconnaître un plongeur. */
const normalizedName = (diver) => simplifiedText(`${diver.nom} ${diver.prenom}`);

/**
 * Prépare l'ajout d'une sortie partagée aux données locales, sans les modifier.
 * Chaque plongeur du fichier est reconnu (même identifiant et même nom, ou à défaut même nom) :
 * la fiche locale est alors conservée ; sinon il est ajouté au fichier des plongeurs.
 * @param {{divers: Diver[], sorties: Outing[]}} data données locales
 * @param {{sortie: Outing, divers: Diver[]}} shared fichier de partage
 * @returns {{outing: Outing, newDivers: Diver[], existingOuting: ?Outing}}
 *   outing : la sortie, avec les identifiants des plongeurs locaux ;
 *   newDivers : plongeurs à ajouter ; existingOuting : sortie locale de même identifiant (à remplacer).
 */
function mergeSharedOuting(data, shared) {
  const localIds = new Set(data.divers.map((diver) => diver.id));
  /** Identifiant du fichier → identifiant local. */
  const idMap = new Map();
  const newDivers = [];

  for (const diver of shared.divers) {
    const local =
      data.divers.find((other) => other.id === diver.id && normalizedName(other) === normalizedName(diver)) ||
      data.divers.find((other) => normalizedName(other) === normalizedName(diver));
    if (local) {
      idMap.set(diver.id, local.id);
    } else {
      const id = localIds.has(diver.id) ? newId() : diver.id;
      localIds.add(id);
      idMap.set(diver.id, id);
      newDivers.push({ ...deepCopy(diver), id });
    }
  }

  const localId = (id) => idMap.get(id) ?? id;
  const outing = deepCopy(shared.sortie);
  outing.parts = Object.fromEntries(Object.entries(outing.parts).map(([id, activity]) => [localId(id), activity]));
  outing.dp = outing.dp ? localId(outing.dp) : '';
  for (const group of outing.pals) {
    group.g = group.g ? localId(group.g) : null;
    group.m = group.m.map(localId);
  }
  const existingOuting = data.sorties.find((other) => other.id === outing.id) || null;
  return { outing, newDivers, existingOuting };
}

/** Description courte d'une sortie : « du 05/12/2026 à Épave du Donator (plongée n° 1) ». */
const outingDescription = (outing) => `du ${formatDate(outing.date)}${outing.site ? ' à ' + outing.site : ''} (plongée n° ${outing.n})`;

/** Exporte la sortie courante dans un fichier (menu de partage du téléphone si possible, sinon téléchargement). */
async function shareOuting(outing) {
  const data = buildSharedOuting(outing, state.divers, state.club);
  const fileName = `palanquees-${outing.date}-${fileNamePart(outing.site || 'sortie')}-p${outing.n}.json`;
  const file = new File([JSON.stringify(data, null, 1)], fileName, { type: 'application/json' });
  await shareOrDownloadFile(file, `Palanquées ${outingDescription(outing)}`);
}

/**
 * Ajoute (ou remplace) une sortie partagée, après confirmation, et affiche ses palanquées.
 * @param {object} shared fichier de partage déjà vérifié (cleanSharedOuting)
 */
async function importSharedOuting(shared) {
  const { outing, newDivers, existingOuting } = mergeSharedOuting(state, shared);
  const added = newDivers.length ? ` ${newDivers.length} plongeur(s) inconnu(s) seront ajoutés au fichier des plongeurs.` : '';
  const question = existingOuting
    ? `La sortie ${outingDescription(outing)} existe déjà : la remplacer par celle du fichier ?${added}`
    : `Ajouter la sortie ${outingDescription(outing)} et ses ${outing.pals.length} palanquée(s) ?${added}`;
  if (!(await askConfirmation(question, existingOuting ? 'Remplacer' : 'Ajouter'))) return;

  state.divers.push(...newDivers);
  state.sorties = state.sorties.filter((other) => other !== existingOuting);
  state.sorties.push(outing);
  state.cur = outing.id;
  saveState();
  currentScreen = 'palanquees';
  selectedDiverId = null;
  render();
}
