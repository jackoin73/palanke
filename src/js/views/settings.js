/**
 * Palanké — écran « Paramètres » : préférences du DP (ouvert depuis le menu, voir js/menu.js).
 *
 * Sécurité (PpO₂ maximale, alerte de retard), valeurs d'une nouvelle sortie, affichage des plongeurs,
 * club et format de la fiche de sécurité, sites favoris (js/views/sites.js). Les paramètres sont enregistrés avec les données
 * (`state.reglages`, voir Settings dans js/data.js) : ils suivent donc les sauvegardes.
 *
 * Boutons de choix : attribut `data-setting-choice="valeur"` et `data-setting-name="nom du paramètre"`.
 * Champs : attribut `data-setting-field="nom du paramètre"` (le club garde `data-setting="club"`).
 */

/** Libellés des PpO₂ proposées (en bar) : « 1,4 ». */
const PPO2_LABELS = Object.fromEntries(PPO2_CHOICES.map((ppo2) => [ppo2, formatPressure(ppo2)]));

/** Libellés des délais d'alerte de retard (en minutes : voir le titre du choix), et de l'alerte désactivée. */
const OVERDUE_DELAY_LABELS = Object.fromEntries(
  OVERDUE_DELAY_CHOICES.map((delay) => [delay, delay === OVERDUE_ALERT_OFF ? 'Désactivée' : String(delay)]),
);

/** Libellés de l'âge affiché à côté des plongeurs. */
const AGE_DISPLAY_LABELS = { mineurs: 'Mineurs seulement', tous: 'Tous', jamais: 'Jamais' };

/** Libellés d'un paramètre oui / non. */
const SHOWN_LABELS = { true: 'Affiché', false: 'Masqué' };

/**
 * Rangée de boutons d'un paramètre.
 * @param {keyof Settings} name
 * @param {Object<string, string>} labels valeur → libellé
 */
function settingChoice(name, labels) {
  return segmentedButtons(labels, String(currentSettings()[name]), 'data-setting-choice', undefined, `data-setting-name="${name}"`);
}

/**
 * Exemples de profondeurs maximales au nitrox pour la PpO₂ choisie, ex. « 32 % : 40 m · 36 % : 34 m · 40 % : 30 m ».
 */
function nitroxDepthExamples() {
  const ppo2 = maxOxygenPressure();
  return [32, 36, 40].map((oxygen) => `${oxygen} % : ${maxNitroxDepth(oxygen, ppo2)} m`).join(' · ');
}

/** Explication du choix de l'alerte de retard (mise en garde si elle est désactivée). */
function overdueAlertHelp() {
  if (overdueDelay() === OVERDUE_ALERT_OFF) {
    return '<small class="setting-help warning-text">Aucune alerte de retard : surveillez vous-même les heures de sortie des palanquées.</small>';
  }
  return "<small class=\"setting-help\">Délai après l'heure de sortie prévue (heure d'immersion + durée prévue de la palanquée).</small>";
}

/** @returns {{content: string}} */
function renderSettingsScreen() {
  const settings = currentSettings();
  const orientation = state.sheetOrientation === 'portrait' ? 'portrait' : 'paysage';
  const orientationLabels = Object.fromEntries(Object.entries(SHEET_LAYOUTS).map(([key, { label }]) => [key, label]));

  const content = `<h2>Paramètres</h2>
<div class="panel settings"><h3>Sécurité</h3>
<label>PpO₂ maximale au nitrox (bar)</label>${settingChoice('ppo2', PPO2_LABELS)}
<small class="setting-help">1,6 bar au plus. Profondeur max contrôlée sur chaque palanquée au nitrox : ${escapeHtml(nitroxDepthExamples())}.</small>
<label>Alerte « Sortie prévue dépassée » (min de retard)</label>${settingChoice('retard', OVERDUE_DELAY_LABELS)}
${overdueAlertHelp()}</div>

<div class="panel settings"><h3>Nouvelle sortie</h3><div class="fields">
<div><label>Profondeur max du site (m)</label><input type="number" inputmode="numeric" min="0" max="${OUTING_NUMBER_FIELDS.prof[1]}" data-setting-field="prof" value="${escapeHtml(settings.prof)}"></div>
<div><label>Durée de référence (min)</label><input type="number" inputmode="numeric" min="1" max="${OUTING_NUMBER_FIELDS.duree[1]}" data-setting-field="duree" value="${escapeHtml(settings.duree)}"></div></div></div>

<div class="panel settings"><h3>Affichage des plongeurs</h3>
<label>Âge</label>${settingChoice('age', AGE_DISPLAY_LABELS)}
<label>Nitrox</label>${settingChoice('nitrox', SHOWN_LABELS)}
<label>Formation en cours</label>${settingChoice('formation', SHOWN_LABELS)}
<small class="setting-help">À côté des noms, dans les listes et les palanquées. La fiche de sécurité n'est pas modifiée.</small></div>

<div class="panel settings"><h3>Fiche de sécurité</h3><div class="fields">
<div><label>Club</label><input data-setting="club" value="${escapeHtml(state.club)}" placeholder="Nom du club, en tête de la fiche"></div></div>
<label>Format</label>${segmentedButtons(orientationLabels, orientation, 'data-sheet-orientation')}</div>
${renderFavoriteSitesSettings()}`;
  return { content };
}

/**
 * Change un paramètre choisi avec un bouton (valeur lue dans un attribut : texte à convertir).
 * La valeur passe par cleanSettings : une valeur inattendue redevient la valeur par défaut.
 * @param {keyof Settings} name
 * @param {string} value
 */
function setSettingChoice(name, value) {
  const converted = { true: true, false: false }[value] ?? (/^\d+(\.\d+)?$/.test(value) ? Number(value) : value);
  state.reglages = cleanSettings({ ...state.reglages, [name]: converted });
}

/**
 * Change une valeur numérique saisie (profondeur, durée d'une nouvelle sortie), dans les mêmes limites
 * que les champs de la sortie : trop grande, elle est refusée.
 * @param {'prof'|'duree'} name
 * @param {string} value
 * @returns {?string} message à afficher si la valeur est refusée
 */
function setSettingField(name, value) {
  const refusal = tooLargeNumberMessage(value, OUTING_NUMBER_FIELDS[name][1]);
  if (refusal) return refusal;
  state.reglages = cleanSettings({ ...state.reglages, [name]: value });
  return null;
}
