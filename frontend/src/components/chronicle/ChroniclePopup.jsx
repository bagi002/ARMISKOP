import useChronicleAutoOpen from '../../hooks/useChronicleAutoOpen';
import { GameButton, GameModal } from '../ui';
import ChronicleEditionView from './ChronicleEditionView';

// Izdanje hronike koje iskace posle poteza (REQ-SW-592: GameModal, novine ostaju unutra);
// zatvaranje (Esc, klik van, ESC dugme) ili prelazak na link ga oznacava procitanim.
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
      footer={<GameButton to={`/simulations/${simulationId}/chronicle`} onClick={close}>Arhiva hronike</GameButton>}
    >
      <ChronicleEditionView edition={edition} simulationId={simulationId} onNavigate={close} />
    </GameModal>
  );
}

export default ChroniclePopup;
