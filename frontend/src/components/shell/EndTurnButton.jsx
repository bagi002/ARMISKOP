import { useEffect } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useReadyToggle from '../../hooks/useReadyToggle';
import useShortcutMode from '../../hooks/useShortcutMode';
import { isEndTurnKey } from '../../utils/gameShellUi';
import { isTypingEvent } from '../../utils/keyboardTargetUi';
import { GAME_DRAWER_SELECTOR, MODAL_DIALOG_SELECTOR } from '../../utils/drawerFocusUi';
import { resolveTurnControl } from '../../utils/turnControlUi';
import { GameButton } from '../ui';
import TurnProcessingOverlay from './TurnProcessingOverlay';
import TurnSlot from './TurnSlot';

// Single player (REQ-SW-580): "Zavrsi potez" (Enter / razmak). Jedini igrac je odmah "svi spremni", pa backend izvrsi
// potez sa podrazumijevanim obracunom bitaka. Poslije neuspjelog obracuna isto dugme ponavlja zahtjev (REQ-SW-953).
function EndTurnButton() {
  const { ownedStates } = useMultiplayer();
  const ready = useReadyToggle();
  const shortcutMode = useShortcutMode();
  const control = resolveTurnControl({ ...ready, autoSeat: true, hasState: Boolean(ownedStates?.length) });
  const canEnd = control.action === 'end' && ready.canAct && !control.isBusy;

  useEffect(() => {
    const onKey = (event) => {
      const target = event.target;
      if (!isEndTurnKey({
        key: event.key,
        targetTag: target?.tagName,
        isEditable: isTypingEvent(event),
        hasOpenDialog: Boolean(document.querySelector(`${MODAL_DIALOG_SELECTOR}, ${GAME_DRAWER_SELECTOR}`)),
        hasModifier: event.ctrlKey || event.altKey || event.metaKey,
        isRepeat: event.repeat,
        allowSpace: shortcutMode === 'single'
      })) return;
      event.preventDefault();
      if (canEnd) ready.markReady();
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  });

  return (
    <TurnSlot error={ready.error}>
      <TurnProcessingOverlay active={control.startsTurn} />
      {control.note ? <p className="gs-turn-note">{control.note}</p> : (
        <GameButton variant="primary" className="gs-turn-button" shortcut="Enter" onClick={ready.markReady}
          disabled={!ready.canAct} busy={control.isBusy} busyLabel={control.busyLabel}>
          {control.label}
        </GameButton>
      )}
    </TurnSlot>
  );
}

export default EndTurnButton;
