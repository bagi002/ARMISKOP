import { MOTION, playMotion } from './motion.js';
import { isMotionReduced } from './motionPreference.js';

// Izlaz prozora (REQ-SW-1415). React je prozor već uklonio, pa se isti element na 120 ms vrati kao slika: bez uloge, oznaka i
// fokusa, pa ga ne vide ni čitač ekrana ni provjere „da li je prozor otvoren“.
const IDENTITY = ['id', 'role', 'aria-modal', 'aria-live', 'data-game-drawer', 'data-turn-dialog', 'data-tour', 'name'];
// Hroniku i izvještaj poteza prepoznaju po klasi drugi ekrani koji čekaju da se zatvore.
const SKIPPED = '.chronicle-modal, .turn-report';
const OPEN_WINDOW = '[role="dialog"][aria-modal="true"]';
const SCROLLERS = '.ui-modal-body, .ks-scroll, .ui-table-wrap';

const EXITS = {
  window: (element) => [
    playMotion(element.querySelector('.ui-modal'), [{ transform: 'none' }, { transform: 'translateY(8px)' }], { duration: MOTION.exit, fill: 'forwards' }),
    playMotion(element, [{ opacity: 1 }, { opacity: 0 }], { duration: MOTION.exit, fill: 'forwards' })
  ],
  drawer: (element) => [playMotion(element, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(24px)' }], { duration: MOTION.exit, fill: 'forwards' })],
  cover: (element) => [playMotion(element, [{ opacity: 1 }, { opacity: 0 }], { duration: MOTION.exit, fill: 'forwards' })]
};

function toPicture(element) {
  for (const node of [element, ...element.querySelectorAll('*')]) IDENTITY.forEach((name) => node.removeAttribute(name));
  element.setAttribute('aria-hidden', 'true');
  element.setAttribute('data-exit', '');
  element.inert = true;
}

// Zove se dok je element još u dokumentu; slika se pravi tek kad ga React zaista ukloni.
function playExit(element, kind) {
  if (typeof element?.animate !== 'function' || isMotionReduced() || element.matches(SKIPPED) || element.querySelector(SKIPPED)) return;
  const scrolled = [element, ...element.querySelectorAll(SCROLLERS)].filter((node) => node.scrollTop || node.scrollLeft).map((node) => [node, node.scrollTop, node.scrollLeft]);
  queueMicrotask(() => {
    // Još je tu (samo ponovno iscrtavanje) ili ga je drugi prozor već zamijenio: slika bi treperila preko njega.
    if (element.isConnected || document.querySelector(OPEN_WINDOW)) return;
    toPicture(element);
    document.body.appendChild(element);
    scrolled.forEach(([node, top, left]) => { node.scrollTop = top; node.scrollLeft = left; });
    const remove = () => element.remove();
    EXITS[kind](element).at(-1)?.finished.then(remove, remove);
    setTimeout(remove, MOTION.exit * 3);
  });
}

export { playExit };
