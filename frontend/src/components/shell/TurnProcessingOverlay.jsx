import { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { useUiStyle } from '../../context/UiStyleContext';
import useTurnDialogFocus from '../../hooks/useTurnDialogFocus';
import { playSound } from '../../utils/gameSound';
import TurnFlyover from './TurnFlyover';
import TurnHourglass from './TurnHourglass';

const PHASES = [
  { key: 'calculation', label: 'Obračun svijeta', message: 'Obrađuju se kretanja, bitke i privreda.' },
  { key: 'decisions', label: 'Odluke', message: 'Na redu su odluke vlada, generala i uprava.' },
  { key: 'chronicle', label: 'Hronika', message: 'Priprema se izdanje Hronike Svijeta.' }
];

// Funkcijske tipke i precice pregledaca (F5, Ctrl+R) moraju raditi i dok potez traje.
function blockKey(event) {
  if (event.ctrlKey || event.metaKey || /^F\d+$/.test(event.key)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

function TurnNumbers({ turnNumber }) {
  if (!Number.isInteger(turnNumber) || turnNumber < 0) return null;
  return (
    <div className="gs-turn-numbers">
      <dl><dt>Tekući potez</dt><dd>{turnNumber}</dd></dl>
      <span className="gs-turn-arrow" aria-hidden="true">→</span>
      <dl className="gs-turn-number-next"><dt>Sljedeći potez</dt><dd>{turnNumber + 1}</dd></dl>
    </div>
  );
}

function TurnPhases({ activeIndex }) {
  return (
    <ol className="gs-turn-phases" aria-label="Faze obrade">
      {PHASES.map(({ key, label }, index) => (
        <li key={key} aria-current={index === activeIndex ? 'step' : undefined} data-complete={index < activeIndex || undefined}>
          <span className="gs-turn-phase-mark" aria-hidden="true">{index < activeIndex ? '✓' : ''}</span>
          {label}
          {index < activeIndex ? <span className="visually-hidden"> završeno</span> : null}
        </li>
      ))}
    </ol>
  );
}

// Fokus ide na sam ekran, pa čitač najavi naziv i opis jednom (REQ-SW-1190).
function TurnProcessingScreen({ turnNumber, phase } = {}) {
  const dialogRef = useTurnDialogFocus();
  const id = useId();
  const activeIndex = PHASES.findIndex(({ key }) => key === phase);
  return (
    <div ref={dialogRef} className="gs-turn-processing" data-ui-style={useUiStyle() ?? undefined} role="dialog" aria-modal="true" data-turn-dialog="" tabIndex={-1}
      aria-labelledby={`${id}-title`} aria-describedby={`${id}-text`}>
      <TurnFlyover />
      <div className="gs-turn-processing-scene">
        <div className="gs-turn-instrument">
          <TurnHourglass />
        </div>
        <div className="gs-turn-processing-copy">
          <TurnNumbers turnNumber={turnNumber} />
          <h2 id={`${id}-title`}>Obrada poteza</h2>
          <p id={`${id}-text`}>{PHASES[activeIndex]?.message ?? 'Igra priprema rezultate za sljedeći potez.'}</p>
          <div className="gs-turn-signal" aria-hidden="true"><span /></div>
          {activeIndex >= 0 ? <TurnPhases activeIndex={activeIndex} /> : null}
        </div>
      </div>
    </div>
  );
}

// Ekran preko cijele igre dok traje obracun poteza (REQ-SW-666).
function TurnProcessingOverlay({ active, turnNumber, phase }) {
  useEffect(() => {
    if (!active) return undefined;
    playSound('turn');
    globalThis.addEventListener('keydown', blockKey, true);
    return () => globalThis.removeEventListener('keydown', blockKey, true);
  }, [active]);

  return active ? createPortal(<TurnProcessingScreen turnNumber={turnNumber} phase={phase} />, document.body) : null;
}

export { TurnProcessingScreen };
export default TurnProcessingOverlay;
