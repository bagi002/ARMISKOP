import { useMultiplayer } from '../context/MultiplayerContext';

// U multiplayeru glasanje traje kroz vise poteza i zatvara se samo automatski po pravilima prebrojavanja.
function UnCloseVoteButton({ isBusy, onClose }) {
  const { isMultiplayer } = useMultiplayer();
  if (isMultiplayer) return <small className="muted-text">Glasanje ostaje otvoreno dok se ne dostigne vecina ili ne glasaju sve clanice.</small>;
  return (
    <button type="button" className="button secondary" disabled={isBusy} onClick={onClose}>
      Zatvori glasanje
    </button>
  );
}

export default UnCloseVoteButton;
