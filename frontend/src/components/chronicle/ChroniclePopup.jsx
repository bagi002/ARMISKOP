import { Link } from 'react-router-dom';
import useChronicleAutoOpen from '../../hooks/useChronicleAutoOpen';
import { chronicleEditionPath } from '../../utils/chronicleArchiveUi';
import { GameButton, GameModal, useToast } from '../ui';
import NewspaperReader from '../newspaper/NewspaperReader';

const NOTICE_MS = 12000;

// Novine se poslije poteza otvaraju preko cijelog ekrana (REQ-SW-592, REQ-SW-1379); zatvaranje (Esc ili dugme ESC)
// ili prelazak na vezu označava izdanje pročitanim. Arhiva otvara isto izdanje (REQ-SW-1081).
function ChroniclePopup({ simulationId }) {
  const { notify } = useToast();
  const { edition, close } = useChronicleAutoOpen(simulationId, {
    onNotice: (latest) => notify({
      title: `Izašla je Hronika, broj ${latest.turnNumber}`, tone: 'blue', duration: NOTICE_MS,
      message: <><span>{latest.headline}</span> <Link to={chronicleEditionPath(simulationId, latest.turnNumber)}>Otvori izdanje</Link></>
    })
  });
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
