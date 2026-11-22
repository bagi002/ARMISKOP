import TurnProcessingOverlay from '../shell/TurnProcessingOverlay';
import useReadyToggle from '../../hooks/useReadyToggle';

// Dugme spremnosti u partiji sa vise igraca (REQ-SW-232); logika je u useReadyToggle.
function MultiplayerReadyButton({ className = 'button primary next-turn-button' }) {
  const ready = useReadyToggle();
  const onClick = (event) => {
    if (event?.detail > 1 || ready.isBusy) return;
    ready.toggle();
  };
  const label = ready.isBusy ? 'Obrada...'
    : ready.isReady ? `Spreman ✓ (${ready.readyCount}/${ready.total}) · povuci` : `Sledeci potez (${ready.readyCount}/${ready.total} spremno)`;
  return (
    <span className="multiplayer-ready">
      {/* Poslednji spreman pokrece obracun; ostali ga saznaju iz statusa (REQ-SW-666). */}
      <TurnProcessingOverlay active={ready.isBusy && !ready.isReady && ready.readyCount + 1 >= ready.total} />
      <button type="button" className={`${className} ${ready.isReady ? 'is-ready' : ''}`} onClick={onClick} disabled={ready.isBusy || !ready.canAct}>
        {label}
      </button>
      {ready.error ? <span className="form-message error">{ready.error}</span> : null}
    </span>
  );
}

export default MultiplayerReadyButton;
