// @ts-check
/**
 * Palanké — boîtes de dialogue de l'appli (remplacent confirm() et alert() du navigateur,
 * peu lisibles et affichées avec l'adresse du site : « La page … indique »).
 *
 * Les fonctions renvoient une promesse : `if (await askConfirmation('Supprimer ?', 'Supprimer')) …`.
 * Clavier : Entrée active le bouton sélectionné (la validation, au départ), Échap annule.
 * Un toucher à côté de la boîte annule aussi.
 */

/**
 * Affiche une boîte de dialogue et attend la réponse.
 * @param {{message: string, confirmLabel?: string, cancelLabel?: ?string, isDanger?: boolean}} options
 *   cancelLabel : null pour un simple message (un seul bouton) ;
 *   isDanger : bouton de validation rouge (suppression, remplacement de données).
 * @returns {Promise<boolean>} true si l'utilisateur valide
 */
function showDialog({ message, confirmLabel = 'OK', cancelLabel = null, isDanger = false }) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'dialog-backdrop';
    backdrop.innerHTML =
      `<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dialog-message">` +
      `<p id="dialog-message">${escapeHtml(message)}</p>` +
      `<div class="dialog-buttons">` +
      (cancelLabel ? `<button data-dialog="cancel">${escapeHtml(cancelLabel)}</button>` : '') +
      `<button data-dialog="confirm" class="${isDanger ? 'danger' : 'primary'}">${escapeHtml(confirmLabel)}</button>` +
      `</div></div>`;

    /** Ferme la boîte et donne la réponse. */
    function close(answer) {
      document.removeEventListener('keydown', onKey, true);
      backdrop.remove();
      previousFocus?.focus?.();
      resolve(answer);
    }
    /** Échap annule (Entrée active normalement le bouton qui a le focus). */
    function onKey(event) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      close(false);
    }

    backdrop.addEventListener('click', (event) => {
      event.stopPropagation(); // ne pas déclencher les actions de l'écran en dessous
      const button = /** @type {?HTMLElement} */ (/** @type {Element} */ (event.target).closest('[data-dialog]'));
      if (button) close(button.dataset.dialog === 'confirm');
      else if (event.target === backdrop) close(false);
    });
    document.addEventListener('keydown', onKey, true);

    const previousFocus = /** @type {?HTMLElement} */ (document.activeElement);
    document.body.append(backdrop);
    /** @type {HTMLElement} */ (backdrop.querySelector('[data-dialog=confirm]')).focus();
  });
}

/**
 * Demande confirmation d'une action (boutons « Annuler » et `confirmLabel`, en rouge).
 * @param {string} message question posée, ex. « Supprimer la sortie du 05/12 ? »
 * @param {string} confirmLabel verbe de l'action, ex. « Supprimer »
 * @returns {Promise<boolean>}
 */
const askConfirmation = (message, confirmLabel) => showDialog({ message, confirmLabel, cancelLabel: 'Annuler', isDanger: true });

/**
 * Affiche un message d'information (un seul bouton « OK »).
 * @param {string} message
 * @returns {Promise<boolean>}
 */
const showMessage = (message) => showDialog({ message });
