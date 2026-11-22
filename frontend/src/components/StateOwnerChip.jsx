import { useMultiplayer } from '../context/MultiplayerContext';
import { Chip } from './ui';

// Ko vodi drzavu u partiji sa igracima: cip igraca ("Ti" / ime) ili "AI" samo u GM (REQ-SW-574, REQ-SW-581, REQ-SW-604).
// U SP/MP AI oznaka nestaje da svijet izgleda zivo; cip "Ti" ostaje.
function StateOwnerChip({ stateId }) {
  const { usesSeats, canUseGmTools, isAiState, stateOwner, player } = useMultiplayer();
  if (!usesSeats) return null;
  if (isAiState?.(stateId)) {
    if (!canUseGmTools) return null;
    return <Chip tone="ai" className="ai-state-chip" title="Ovu drzavu vodi AI">AI</Chip>;
  }
  const owner = stateOwner?.(stateId);
  if (!owner) return null;
  const isMine = owner.id === player?.id;
  return (
    <Chip color={owner.color ?? undefined} className="state-owner-chip" title={isMine ? 'Tvoja drzava' : `Vodi igrac ${owner.name}`}>
      {isMine ? 'Ti' : owner.name}
    </Chip>
  );
}

export default StateOwnerChip;
