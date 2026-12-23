import { isMotionReduced } from './motionPreference.js';

// Prelazi koje CSS ne može sam (REQ-SW-1415, Issue #1003): linija kartice, smjer sadržaja, izlaz i brojač. Trajanja su ista
// kao tokeni --ks-prelaz-* u ks-tokens.css. Pokret je samo slika: radnja, fokus i podaci su gotovi prije njega.
const MOTION = Object.freeze({ card: 160, panel: 200, exit: 120, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
const SHIFT_PX = 12;

function playMotion(element, keyframes, options) {
  if (typeof element?.animate !== 'function' || isMotionReduced()) return null;
  return element.animate(keyframes, { easing: MOTION.easing, ...options });
}

// Linija ispod izabrane kartice kreće sa mjesta i širine prethodne. Kartice u različitim redovima nemaju zajednički put.
function slideLine(previous, active) {
  if (!previous?.isConnected || previous === active || typeof active?.getBoundingClientRect !== 'function') return null;
  const from = previous.getBoundingClientRect();
  const to = active.getBoundingClientRect();
  if (!to.width || !from.width || Math.abs(from.bottom - to.bottom) > 2) return null;
  return playMotion(active, [{ transform: `translateX(${from.left - to.left}px) scaleX(${from.width / to.width})` }, { transform: 'none' }],
    { duration: MOTION.card, pseudoElement: '::after' });
}

// Pomak udesno ne smije na trenutak otvoriti vodoravni klizač roditelja.
function hasRoom(element) {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (/auto|scroll/.test(globalThis.getComputedStyle(parent).overflowX)) {
      return element.getBoundingClientRect().right + SHIFT_PX <= parent.getBoundingClientRect().right;
    }
  }
  return true;
}

// direction: 1 kad je nova kartica desno od prethodne, -1 kad je lijevo.
function enterPanel(element, direction) {
  if (typeof element?.animate !== 'function' || isMotionReduced()) return null;
  const from = direction > 0 && !hasRoom(element) ? { opacity: 0 } : { opacity: 0, transform: `translateX(${direction * SHIFT_PX}px)` };
  return playMotion(element, [from, { opacity: 1, transform: 'none' }], { duration: MOTION.card });
}

const bump = (element) => playMotion(element, [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: MOTION.panel });

export { MOTION, bump, enterPanel, playMotion, slideLine };
