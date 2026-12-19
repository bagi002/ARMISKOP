import { useMultiplayer } from '../context/MultiplayerContext';
import { GameButton, LockedAction } from './ui';

// Rucno zatvaranje je GM alat (REQ-SW-573); u partiji sa igracima glasanje traje kroz vise poteza i zatvara se samo automatski po pravilima prebrojavanja.
function UnCloseVoteButton({ isBusy, onClose }) {
  const { canUseGmTools } = useMultiplayer();
  if (!canUseGmTools) {
    return <LockedAction hint="glasanje se zatvara samo kada se dostigne većina ili glasaju sve članice">Zatvori glasanje</LockedAction>;
  }
  return (
    <GameButton disabled={isBusy} onClick={onClose}>
      Zatvori glasanje
    </GameButton>
  );
}

export default UnCloseVoteButton;
