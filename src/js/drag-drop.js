// @ts-check
/**
 * Palanké — glisser-déposer des plongeurs entre palanquées.
 *
 * Souris : on attrape la carte d'un plongeur et on la déplace (le glisser démarre après 8 px).
 * Tactile : appui long (350 ms) puis glisser ; un mouvement plus rapide reste un défilement de la page.
 * Cibles : une palanquée (comme membre), la zone « Guide / Moniteur » d'une palanquée (comme encadrant),
 * ou « À placer » (retiré des palanquées). La page défile automatiquement près des bords.
 *
 * Implémenté avec les Pointer Events (pas l'API HTML5 drag & drop, mal gérée sur mobile).
 */

/** Durée de l'appui long qui démarre un glisser au doigt (ms). */
const LONG_PRESS_DELAY = 350;
/** Déplacement à partir duquel la souris démarre un glisser, ou le doigt annule l'appui long (px). */
const DRAG_THRESHOLD = 8;
/** Zones près du haut et du bas de l'écran qui font défiler la page pendant un glisser (px). */
const AUTO_SCROLL_TOP_ZONE = 90;
const AUTO_SCROLL_BOTTOM_ZONE = 160;
/** Vitesse de défilement maximale (px par image). */
const AUTO_SCROLL_MAX_SPEED = 30;

/**
 * Glisser en cours, ou null.
 * @type {?{diverId: string, source: HTMLElement, x: number, y: number, isTouch: boolean,
 *          started?: boolean, longPressTimer?: number, ghost?: HTMLElement,
 *          offsetX?: number, offsetY?: number, target?: ?HTMLElement}}
 */
let drag = null;

/** Vrai juste après un dépôt : le clic que le navigateur émet ensuite doit être ignoré. */
let ignoreNextClick = false;

/**
 * Élément sur lequel on peut déposer, sous le point (x, y) de l'écran.
 * @returns {?HTMLElement}
 */
function dropTargetAt(x, y) {
  const element = document.elementFromPoint(x, y);
  return element && /** @type {?HTMLElement} */ (element.closest('[data-leader-slot]') || element.closest('[data-group-id], [data-action="drop-in-pool"]'));
}

/** Démarre le glisser : copie flottante de la carte qui suit le pointeur. */
function startDrag() {
  const rect = drag.source.getBoundingClientRect();
  const ghost = /** @type {HTMLElement} */ (drag.source.cloneNode(true));
  drag.started = true;
  drag.offsetX = drag.x - rect.left;
  drag.offsetY = drag.y - rect.top;

  ghost.classList.add('drag-ghost');
  ghost.style.width = rect.width + 'px';
  document.body.append(ghost);
  drag.ghost = ghost;

  drag.source.classList.add('drag-source');
  document.body.classList.add('dragging');
  navigator.vibrate?.(15);
  moveDrag(drag.x, drag.y);
  autoScroll();
}

/** Déplace la copie flottante et surligne la cible survolée. */
function moveDrag(x, y) {
  drag.x = x;
  drag.y = y;
  drag.ghost.style.transform = `translate(${x - drag.offsetX}px,${y - drag.offsetY}px)`;
  const target = dropTargetAt(x, y);
  if (target !== drag.target) {
    drag.target?.classList.remove('drop-target');
    target?.classList.add('drop-target');
    drag.target = target;
  }
}

/** Fait défiler la page tant que le pointeur reste près du haut ou du bas de l'écran. */
function autoScroll() {
  if (!drag?.started) return;
  const height = innerHeight;
  let speed = 0;
  if (drag.y < AUTO_SCROLL_TOP_ZONE) speed = -Math.min(AUTO_SCROLL_MAX_SPEED, (AUTO_SCROLL_TOP_ZONE - drag.y) / 2 + 6);
  else if (drag.y > height - AUTO_SCROLL_BOTTOM_ZONE) speed = Math.min(AUTO_SCROLL_MAX_SPEED, (drag.y - height + AUTO_SCROLL_BOTTOM_ZONE) / 2 + 6);
  if (speed) scrollBy(0, speed);
  requestAnimationFrame(autoScroll);
}

/**
 * Termine (ou annule) le glisser et applique le dépôt.
 * @param {boolean} [shouldDrop] false : annulation (pointeur perdu, défilement…)
 */
function endDrag(shouldDrop) {
  if (!drag) return;
  clearTimeout(drag.longPressTimer);
  const finished = drag;
  drag = null;
  if (!finished.started) return;

  ignoreNextClick = true;
  setTimeout(() => (ignoreNextClick = false));
  finished.ghost.remove();
  finished.target?.classList.remove('drop-target');
  finished.source.classList.remove('drag-source');
  document.body.classList.remove('dragging');

  const outing = currentOuting();
  const target = shouldDrop && finished.target;
  if (!target || !outing) return;

  removeFromGroups(outing, finished.diverId);
  selectedDiverId = null;
  if (!target.matches('[data-action="drop-in-pool"]')) {
    const group = findGroup(outing, /** @type {HTMLElement} */ (target.closest('[data-group-id]')).dataset.groupId);
    moveDiverToGroup(outing, group, finished.diverId, target.matches('[data-leader-slot]'));
  }
  saveState();
  render();
}

document.addEventListener('pointerdown', (event) => {
  const eventTarget = /** @type {Element} */ (event.target);
  const chip = /** @type {?HTMLElement} */ (eventTarget.closest('.chip[data-diver-id]'));
  // Bouton principal seulement, et pas sur le bouton ★ de la carte.
  if (!chip || event.button > 0 || eventTarget.closest('button')) return;
  drag = { diverId: chip.dataset.diverId, source: chip, x: event.clientX, y: event.clientY, isTouch: event.pointerType !== 'mouse' };
  if (drag.isTouch) drag.longPressTimer = setTimeout(() => drag && startDrag(), LONG_PRESS_DELAY);
});

document.addEventListener('pointermove', (event) => {
  if (!drag) return;
  if (drag.started) return moveDrag(event.clientX, event.clientY);
  if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > DRAG_THRESHOLD) {
    // Au doigt, bouger avant la fin de l'appui long = défiler : on abandonne.
    if (drag.isTouch) endDrag();
    else startDrag();
  }
});

document.addEventListener('pointerup', () => endDrag(true));
document.addEventListener('pointercancel', () => endDrag());
// Pendant un glisser au doigt, empêche le navigateur de défiler (écouteur non passif obligatoire).
document.addEventListener('touchmove', (event) => drag?.started && event.preventDefault(), { passive: false });
// Empêche le menu contextuel de l'appui long.
document.addEventListener('contextmenu', (event) => drag && event.preventDefault());
