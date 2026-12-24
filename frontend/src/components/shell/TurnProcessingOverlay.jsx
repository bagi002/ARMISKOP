import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { useUiStyle } from '../../context/UiStyleContext';
import useTurnDialogFocus from '../../hooks/useTurnDialogFocus';
import { playSound } from '../../utils/gameSound';
import { LONG_TURN_MS, LONG_TURN_TEXT, TURN_PHASES, describeDecisionStep } from '../../utils/turnProcessingUi';
import TurnFlyover from './TurnFlyover';
import TurnHourglass from './TurnHourglass';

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
      {TURN_PHASES.map(({ key, label }, index) => (
        <li key={key} aria-current={index === activeIndex ? 'step' : undefined} data-complete={index < activeIndex || undefined}>
          <span className="gs-turn-phase-mark" aria-hidden="true">{index < activeIndex ? '✓' : ''}</span>
          {label}
          {index < activeIndex ? <span className="visually-hidden"> završeno</span> : null}
        </li>
      ))}
    </ol>
  );
}

// Korak odluka i napomena o dužoj obradi (REQ-SW-1454). Mjesto je zauzeto od početka, pa se ekran ne pomjera,
// a čitač ekrana ga ne izgovara jer se mijenja nekoliko puta u potezu.
function TurnStep({ phase, step }) {
  const [isLong, setLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), LONG_TURN_MS);
    return () => clearTimeout(timer);
  }, []);
  const current = phase === 'decisions' ? describeDecisionStep(step) : null;
  return (
    <div className="gs-turn-step" aria-hidden="true">
      <p>{current ? <>Odluke {current.position} od {current.total}: <strong>{current.label}</strong></> : null}</p>
      <p>{isLong ? LONG_TURN_TEXT : null}</p>
    </div>
  );
}

// Fokus ide na sam ekran, pa čitač najavi naziv i opis jednom (REQ-SW-1190).
function TurnProcessingScreen({ turnNumber, phase, step } = {}) {
  const dialogRef = useTurnDialogFocus();
  const id = useId();
  const activeIndex = TURN_PHASES.findIndex(({ key }) => key === phase);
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
          <p id={`${id}-text`}>{TURN_PHASES[activeIndex]?.message ?? 'Igra priprema rezultate za sljedeći potez.'}</p>
          <div className="gs-turn-signal" aria-hidden="true"><span /></div>
          {activeIndex >= 0 ? <TurnPhases activeIndex={activeIndex} /> : null}
          <TurnStep phase={phase} step={step} />
        </div>
      </div>
    </div>
  );
}

// Ekran preko cijele igre dok traje obracun poteza (REQ-SW-666).
function TurnProcessingOverlay({ active, turnNumber, phase, step }) {
  useEffect(() => {
    if (!active) return undefined;
    playSound('turn');
    globalThis.addEventListener('keydown', blockKey, true);
    return () => globalThis.removeEventListener('keydown', blockKey, true);
  }, [active]);

  return active ? createPortal(<TurnProcessingScreen turnNumber={turnNumber} phase={phase} step={step} />, document.body) : null;
}

export { TurnProcessingScreen };
export default TurnProcessingOverlay;
