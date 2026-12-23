import useChronicleAutoOpen from '../../hooks/useChronicleAutoOpen';
import { chronicleEditionPath } from '../../utils/chronicleArchiveUi';
import { GameButton, GameModal } from '../ui';
import NewspaperReader from '../newspaper/NewspaperReader';

// Novine se poslije poteza otvaraju preko cijelog ekrana (REQ-SW-592, REQ-SW-1379); zatvaranje (Esc ili dugme ESC)
// ili prelazak na vezu označava izdanje pročitanim. Arhiva otvara isto izdanje (REQ-SW-1081).
function ChroniclePopup({ simulationId }) {
  const { edition, close } = useChronicleAutoOpen(simulationId);
  if (!edition) return null;
  return (
    <GameModal
      isOpen
      title={`Hronika, broj ${edition.turnNumber}`}
      onClose={close}
      className="chronicle-modal"
    >
      <NewspaperReader edition={edition} simulationId={simulationId} onNavigate={close} autoFocus
        actions={<GameButton size="small" to={chronicleEditionPath(simulationId, edition.turnNumber)} onClick={close}>Arhiva hronike</GameButton>} />
    </GameModal>
  );
}

export default ChroniclePopup;
