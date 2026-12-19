const MODAL_DIALOG_SELECTOR = '[role="dialog"][aria-modal="true"]';
const GAME_DRAWER_SELECTOR = '[data-game-drawer]';

function bindDrawerFocus(page, drawer, onClose) {
  const opener = page.activeElement;
  const initialFocus = drawer.querySelector('button:not([disabled])') ?? drawer;
  if (!page.querySelector(MODAL_DIALOG_SELECTOR)) initialFocus.focus();

  function onKeyDown(event) {
    if (event.key !== 'Escape' || event.defaultPrevented || page.querySelector(MODAL_DIALOG_SELECTOR)) return;
    const drawers = page.querySelectorAll(GAME_DRAWER_SELECTOR);
    if (drawers[drawers.length - 1] !== drawer) return;
    event.preventDefault();
    event.stopPropagation();
    onClose();
  }

  page.addEventListener('keydown', onKeyDown);
  return () => {
    page.removeEventListener('keydown', onKeyDown);
    const focus = page.activeElement;
    if ((drawer.contains(focus) || focus === page.body) && opener?.isConnected) opener.focus();
  };
}

export { bindDrawerFocus, GAME_DRAWER_SELECTOR, MODAL_DIALOG_SELECTOR };
