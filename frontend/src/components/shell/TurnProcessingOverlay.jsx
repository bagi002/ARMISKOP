import { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { useUiStyle } from '../../context/UiStyleContext';
import useTurnDialogFocus from '../../hooks/useTurnDialogFocus';

// Funkcijske tipke i precice pregledaca (F5, Ctrl+R) moraju raditi i dok potez traje.
function blockKey(event) {
  if (event.ctrlKey || event.metaKey || /^F\d+$/.test(event.key)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

// Fokus ide na sam ekran, pa čitač najavi naziv i opis jednom; zaseban role="status" bi ih ponovio (REQ-SW-1190).
function TurnProcessingScreen() {
  const dialogRef = useTurnDialogFocus();
  const id = useId();
  return (
    <div ref={dialogRef} className="gs-turn-processing" data-ui-style={useUiStyle() ?? undefined} role="dialog" aria-modal="true" data-turn-dialog="" tabIndex={-1}
      aria-labelledby={`${id}-title`} aria-describedby={`${id}-text`}>
      <div className="gs-turn-processing-card">
        <svg className="gs-hourglass" viewBox="0 0 64 88" aria-hidden="true">
          <path className="gs-hourglass-frame" d="M8 4h48M8 84h48M14 4v10c0 14 14 20 14 30S14 60 14 74v10M50 4v10c0 14-14 20-14 30s14 16 14 30v10" />
          <path className="gs-hourglass-top" d="M19 18h26c-2 10-11 14-13 22-2-8-11-12-13-22z" />
          <path className="gs-hourglass-stream" d="M32 42v34" />
          <path className="gs-hourglass-bottom" d="M19 80c2-11 8-16 13-16s11 5 13 16z" />
        </svg>
        <h2 id={`${id}-title`}>Obrada poteza</h2>
        <p id={`${id}-text`}>Vlade, generali i hronika završavaju potez.</p>
      </div>
    </div>
  );
}

// Ekran preko cijele igre dok traje obracun poteza (REQ-SW-666).
function TurnProcessingOverlay({ active }) {
  useEffect(() => {
    if (!active) return undefined;
    globalThis.addEventListener('keydown', blockKey, true);
    return () => globalThis.removeEventListener('keydown', blockKey, true);
  }, [active]);

  return active ? createPortal(<TurnProcessingScreen />, document.body) : null;
}

export { TurnProcessingScreen };
export default TurnProcessingOverlay;
