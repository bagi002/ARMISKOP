import { useEffect } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useEndTurnCheck from '../../hooks/useEndTurnCheck';
import useReadyToggle from '../../hooks/useReadyToggle';
import useShortcutMode from '../../hooks/useShortcutMode';
import { isEndTurnEvent } from '../../utils/gameShellUi';
import { GAME_DRAWER_SELECTOR, MODAL_DIALOG_SELECTOR } from '../../utils/drawerFocusUi';
import { requestTurnRefresh } from '../../utils/multiplayerSeat';
import { resolveTurnControl } from '../../utils/turnControlUi';
import { GameButton } from '../ui';
import EndTurnCheckPopover from './EndTurnCheckPopover';
import TurnProcessingOverlay from './TurnProcessingOverlay';
import TurnSlot from './TurnSlot';

// Single player (REQ-SW-580): "Zavrsi potez" (Enter / razmak). Jedini igrac je odmah "svi spremni", pa backend izvrsi
// potez sa podrazumijevanim obracunom bitaka. Poslije neuspjelog obracuna isto dugme ponavlja zahtjev (REQ-SW-953).
function EndTurnButton() {
  const { simulationId, player, players, ownedStates, status, setInboxOpen } = useMultiplayer();
  const ready = useReadyToggle();
  const shortcutMode = useShortcutMode();
  const check = useEndTurnCheck({ simulationId, player, players, ownedStates, status });
  const control = resolveTurnControl({ ...ready, autoSeat: true, hasState: Boolean(ownedStates?.length) });
  const actions = { end: ready.markReady, reload: requestTurnRefresh };
  const rawAct = ready.canAct && !control.isBusy ? actions[control.action] : null;
  const act = rawAct ? () => (control.action === 'end' ? check.guard(rawAct) : rawAct()) : null;

  useEffect(() => {
    const onKey = (event) => {
      const hasOpenDialog = check.isOpen || Boolean(document.querySelector(`${MODAL_DIALOG_SELECTOR}, ${GAME_DRAWER_SELECTOR}`));
      if (!isEndTurnEvent(event, { hasOpenDialog, allowSpace: shortcutMode === 'single' })) return;
      event.preventDefault();
      act?.();
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  });

  return (
    <TurnSlot error={control.error || ready.error}>
      <TurnProcessingOverlay active={control.isProcessing} turnNumber={status?.turnNumber} phase={status?.processingPhase} />
      {control.note ? <p className="gs-turn-note">{control.note}</p> : (
        <GameButton variant="primary" className="gs-turn-button" shortcut="Enter" onClick={() => act?.()}
          disabled={!ready.canAct} busy={control.isBusy} busyLabel={control.busyLabel}>
          {control.label}
        </GameButton>
      )}
      {check.isOpen ? (
        <EndTurnCheckPopover
          items={check.items}
          total={check.total}
          extraCount={check.extraCount}
          confirmLabel="Ipak završi potez"
          onConfirm={check.confirm}
          onClose={check.close}
          onOpenInbox={(id) => setInboxOpen?.(true, id)}
        />
      ) : null}
    </TurnSlot>
  );
}

export default EndTurnButton;
