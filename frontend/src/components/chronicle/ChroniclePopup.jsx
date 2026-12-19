import useChronicleAutoOpen from '../../hooks/useChronicleAutoOpen';
import { chronicleEditionPath } from '../../utils/chronicleArchiveUi';
import { GameButton, GameModal } from '../ui';
import ChronicleEditionView from './ChronicleEditionView';

// Izdanje hronike koje iskace posle poteza (REQ-SW-592: GameModal, novine ostaju unutra);
// zatvaranje (Esc, klik van, ESC dugme) ili prelazak na link ga oznacava procitanim. Arhiva otvara isto izdanje (REQ-SW-1081).
function ChroniclePopup({ simulationId }) {
  const { edition, close } = useChronicleAutoOpen(simulationId);
  if (!edition) return null;
  return (
    <GameModal
      isOpen
      eyebrow="Hronika svijeta"
      title={`Izdanje poteza ${edition.turnNumber}`}
      onClose={close}
      className="chronicle-modal"
      footer={<GameButton to={chronicleEditionPath(simulationId, edition.turnNumber)} onClick={close}>Arhiva hronike</GameButton>}
    >
      <ChronicleEditionView edition={edition} simulationId={simulationId} onNavigate={close} />
    </GameModal>
  );
}

export default ChroniclePopup;
