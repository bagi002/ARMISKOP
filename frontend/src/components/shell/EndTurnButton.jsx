import { useEffect } from 'react';
import useReadyToggle from '../../hooks/useReadyToggle';
import { isEndTurnKey } from '../../utils/gameShellUi';
import { GameButton } from '../ui';
import TurnProcessingOverlay from './TurnProcessingOverlay';
import { GAME_DRAWER_SELECTOR, MODAL_DIALOG_SELECTOR } from '../../utils/drawerFocusUi';

// Single player (REQ-SW-580): veliko zlatno "Zavrsi potez" (Enter / razmak). Jedini igrac je odmah "svi spremni",
// pa backend izvrsi potez sa podrazumijevanim obracunom bitaka, bez modala.
function EndTurnButton() {
  const ready = useReadyToggle();

  useEffect(() => {
    const onKey = (event) => {
      const target = event.target;
      if (!isEndTurnKey({
        key: event.key,
        targetTag: target?.tagName,
        isEditable: Boolean(target?.isContentEditable),
        hasOpenDialog: Boolean(document.querySelector(`${MODAL_DIALOG_SELECTOR}, ${GAME_DRAWER_SELECTOR}`)),
        hasModifier: event.ctrlKey || event.altKey || event.metaKey
      })) return;
      event.preventDefault();
      if (!ready.isBusy && !ready.isReady) ready.toggle();
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  });

  return (
    <div className="gs-turn" data-tour="end-turn">
      <TurnProcessingOverlay active={ready.isBusy} />
      <GameButton variant="primary" className="gs-end-turn" shortcut="Enter" onClick={ready.toggle} disabled={ready.isBusy || ready.isReady || !ready.canAct}>
        {ready.isBusy || ready.isReady ? 'Obrada poteza...' : 'Zavrsi potez'}
      </GameButton>
      {ready.error ? <span className="gs-turn-error" role="alert">{ready.error}</span> : null}
    </div>
  );
}

export default EndTurnButton;
