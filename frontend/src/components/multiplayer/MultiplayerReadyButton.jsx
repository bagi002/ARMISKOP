import { useMultiplayer } from '../../context/MultiplayerContext';
import useReadyToggle from '../../hooks/useReadyToggle';
import { requestTurnRefresh } from '../../utils/multiplayerSeat';
import { resolveTurnControl } from '../../utils/turnControlUi';
import ReadinessSummary from '../shell/ReadinessSummary';
import TurnProcessingOverlay from '../shell/TurnProcessingOverlay';
import TurnSlot from '../shell/TurnSlot';
import { GameButton } from '../ui';

// Spremnost u partiji sa vise igraca (REQ-SW-232, REQ-SW-953): status "Spremni 2 od 4" je odvojen od radnje
// "Spreman za potez" / "Povuci spremnost". Poslednji spreman pokrece obracun; ostali ga saznaju iz statusa (REQ-SW-666).
function MultiplayerReadyButton() {
  const { ownedStates, status, player } = useMultiplayer();
  const ready = useReadyToggle();
  const control = resolveTurnControl({ ...ready, hasState: Boolean(ownedStates?.length) });
  // Drugi klik dvoklika ne smije odmah povuci spremnost.
  const onClick = (event) => {
    if (event.detail > 1) return;
    if (control.action === 'reload') requestTurnRefresh();
    else ready.toggle();
  };
  return (
    <TurnSlot error={control.error || ready.error}>
      <TurnProcessingOverlay active={control.isProcessing} turnNumber={status?.turnNumber} phase={status?.processingPhase} />
      <ReadinessSummary summary={control.summary} players={status?.players} playerId={player?.id} />
      {control.note ? <p className="gs-turn-note">{control.note}</p> : (
        <GameButton variant={control.action === 'withdraw' && !control.isProcessing ? 'secondary' : 'primary'} className="gs-turn-button" onClick={onClick}
          disabled={!ready.canAct || ready.total === 0} busy={control.isBusy} busyLabel={control.busyLabel}>
          {control.label}
        </GameButton>
      )}
    </TurnSlot>
  );
}

export default MultiplayerReadyButton;
