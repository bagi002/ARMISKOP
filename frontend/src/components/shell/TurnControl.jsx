import BattleRoundApprovalModal from '../BattleRoundApprovalModal';
import MultiplayerReadyButton from '../multiplayer/MultiplayerReadyButton';
import TurnProcessingOverlay from './TurnProcessingOverlay';
import EndTurnButton from './EndTurnButton';
import { GameButton } from '../ui';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useNextTurnApproval from '../../hooks/useNextTurnApproval';
import { useShellTurnAdvanced } from './shellTurnContext';

// "Sledeci potez" u HUD-u, dostupan sa svakog ekrana partije (REQ-SW-572). GM: predlog obracuna bitaka
// (red odluka je u ladici depesa, REQ-SW-575); mod sa sjedistima: dugme spremnosti igraca.
function GmTurnControl({ simulationId, onAdvanced }) {
  const nextTurn = useNextTurnApproval(simulationId, onAdvanced);

  return (
    <div className="gs-turn" data-tour="end-turn">
      <TurnProcessingOverlay active={nextTurn.isProcessing} />
      <GameButton variant="primary" onClick={nextTurn.startNextTurn} disabled={nextTurn.isAdvancing}>
        {nextTurn.isAdvancing ? 'Obrada poteza...' : 'Sledeci potez'}
      </GameButton>
      {nextTurn.error ? <span className="gs-turn-error" role="alert">{nextTurn.error}</span> : null}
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
    </div>
  );
}

// Bez `onAdvanced` (dugme na Stabu) koristi se povratni poziv ljuske iz konteksta.
function TurnControl({ simulationId, onAdvanced }) {
  const multiplayer = useMultiplayer();
  const shellAdvanced = useShellTurnAdvanced();
  const advanced = onAdvanced ?? shellAdvanced;
  if (multiplayer.isLoading) return null;
  if (!multiplayer.usesReadyTurn) return <GmTurnControl simulationId={simulationId} onAdvanced={advanced} />;
  if (!multiplayer.player) return null;
  if (multiplayer.autoSeat) return <EndTurnButton />;
  return <div className="gs-turn" data-tour="end-turn"><MultiplayerReadyButton className="ui-button variant-primary" /></div>;
}

export default TurnControl;
