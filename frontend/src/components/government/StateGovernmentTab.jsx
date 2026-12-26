import { useMemo } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useStateGovernment from '../../hooks/useStateGovernment';
import { applyReshuffleDraft, buildCabinet } from '../../utils/governmentCabinetUi';
import { EmptyState, ErrorState, GameButton, LoadingState } from '../ui';
import CabinetDesk from './cabinet/CabinetDesk';
import useCabinetReshuffleDraft from '../../hooks/useCabinetReshuffleDraft';

// Sekcija "Vlada" (REQ-SW-624): učitavanje kabineta i nacrta rekonstrukcije za CabinetDesk.
// Oznaka AI/igrac na karticama postoji samo u GM partiji.
function StateGovernmentTab({ simulationId, stateId }) {
  const { ownsState, canUseGmTools } = useMultiplayer();
  const government = useStateGovernment(simulationId, stateId);
  const { record } = government;
  const reshuffle = useCabinetReshuffleDraft({ record, government });
  const cabinet = useMemo(() => {
    if (!record) return null;
    const built = buildCabinet(record, { showControl: Boolean(canUseGmTools) });
    return reshuffle.active ? applyReshuffleDraft(built, reshuffle.draft) : built;
  }, [record, canUseGmTools, reshuffle.active, reshuffle.draft]);
  const canEdit = ownsState(Number(stateId));

  if (!record) {
    return government.error
      ? <ErrorState message={government.error} action={<GameButton onClick={government.reload}>Pokušaj ponovo</GameButton>} />
      : <LoadingState message="Učitavanje vlade…" />;
  }
  if (!record.canHaveGovernment) return <EmptyState title="UN nema vladu" message="Ujedinjene nacije nemaju premijera ni ministre." />;

  return <CabinetDesk government={government} cabinet={cabinet} reshuffle={reshuffle} simulationId={simulationId}
    stateId={stateId} canEdit={canEdit} canUseGmTools={canUseGmTools} />;
}

export default StateGovernmentTab;
