import { useMultiplayer } from '../../context/MultiplayerContext';
import useEndTurnCheck from '../../hooks/useEndTurnCheck';
import useReadyToggle from '../../hooks/useReadyToggle';
import { requestTurnRefresh } from '../../utils/multiplayerSeat';
import { resolveTurnControl } from '../../utils/turnControlUi';
import EndTurnCheckPopover from '../shell/EndTurnCheckPopover';
import ReadinessSummary from '../shell/ReadinessSummary';
import TurnProcessingOverlay from '../shell/TurnProcessingOverlay';
import TurnSlot from '../shell/TurnSlot';
import { GameButton } from '../ui';

// Spremnost u partiji sa vise igraca (REQ-SW-232, REQ-SW-953): status "Spremni 2 od 4" je odvojen od radnje
// "Spreman za potez" / "Povuci spremnost". Poslednji spreman pokrece obracun; ostali ga saznaju iz statusa (REQ-SW-666).
function MultiplayerReadyButton() {
  const { simulationId, ownedStates, status, player, players, setInboxOpen } = useMultiplayer();
  const ready = useReadyToggle();
  const check = useEndTurnCheck({ simulationId, player, players, ownedStates, status });
  const control = resolveTurnControl({ ...ready, hasState: Boolean(ownedStates?.length) });
  // Drugi klik dvoklika ne smije odmah povuci spremnost.
  const onClick = (event) => {
    if (event.detail > 1) return;
    if (control.action === 'reload') requestTurnRefresh();
    else if (control.action === 'ready') check.guard(ready.toggle);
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
      {check.isOpen ? (
        <EndTurnCheckPopover
          items={check.items}
          total={check.total}
          extraCount={check.extraCount}
          confirmLabel="Ipak spreman za potez"
          onConfirm={check.confirm}
          onClose={check.close}
          onOpenInbox={(id) => setInboxOpen?.(true, id)}
        />
      ) : null}
    </TurnSlot>
  );
}

export default MultiplayerReadyButton;
