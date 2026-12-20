import BattleRoundApprovalModal from '../BattleRoundApprovalModal';
import MultiplayerReadyButton from '../multiplayer/MultiplayerReadyButton';
import { GameButton } from '../ui';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useNextTurnApproval from '../../hooks/useNextTurnApproval';
import { PROCESSING_LABEL } from '../../utils/turnControlUi';
import EndTurnButton from './EndTurnButton';
import TurnProcessingOverlay from './TurnProcessingOverlay';
import TurnSlot from './TurnSlot';

// GM (REQ-SW-572): "Sljedeci potez" prvo nudi predlog obracuna bitaka; red odluka je u ladici depesa (REQ-SW-575).
function GmTurnControl({ simulationId, onAdvanced, turnNumber }) {
  const nextTurn = useNextTurnApproval(simulationId, onAdvanced);

  return (
    <TurnSlot error={nextTurn.error}>
      <TurnProcessingOverlay active={nextTurn.isProcessing} turnNumber={turnNumber} />
      <GameButton variant="primary" className="gs-turn-button" onClick={nextTurn.startNextTurn}
        busy={nextTurn.isAdvancing} busyLabel={PROCESSING_LABEL}>
        Sljedeći potez
      </GameButton>
      {nextTurn.preview ? (
        <BattleRoundApprovalModal
          preview={nextTurn.preview}
          draft={nextTurn.draft}
          onDraftChange={nextTurn.setDraft}
          approvalError={nextTurn.approvalError}
          isBusy={nextTurn.isAdvancing}
          onApprove={nextTurn.approve}
          onClose={nextTurn.cancel}
        />
      ) : null}
    </TurnSlot>
  );
}

// Jedina kontrola poteza u partiji, uvijek u HUD-u (REQ-SW-953). Mod bira radnju kroz sposobnosti partije.
function TurnControl({ simulationId, onAdvanced, turnNumber }) {
  const multiplayer = useMultiplayer();
  if (multiplayer.isLoading) return <TurnSlot />;
  if (!multiplayer.usesReadyTurn) return <GmTurnControl simulationId={simulationId} onAdvanced={onAdvanced} turnNumber={turnNumber} />;
  if (!multiplayer.player) return <TurnSlot />;
  return multiplayer.autoSeat ? <EndTurnButton /> : <MultiplayerReadyButton />;
}

export default TurnControl;
