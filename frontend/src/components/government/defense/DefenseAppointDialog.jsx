import { DEFENSE_POST } from '../../../utils/defenseDeskUi';
import { GameModal } from '../../ui';
import CandidatePicker from '../CandidatePicker';

// Izbor ministra odbrane (`candidate=1`): isti dijalog iz Pregleda i Mandata (REQ-SW-1411).
function DefenseAppointDialog({ government, post, isOpen, onClose }) {
  const appoint = async (engineer) => {
    if (await government.appoint(DEFENSE_POST, engineer, post.label)) onClose();
  };
  return (
    <GameModal isOpen={Boolean(post && isOpen)} title="Imenuj nosioca Odbrane" onClose={government.busy ? undefined : onClose}>
      {post && isOpen ? <CandidatePicker record={government.record} post={post} busy={government.busy} onPick={appoint} onBack={onClose} /> : null}
    </GameModal>
  );
}

export default DefenseAppointDialog;
