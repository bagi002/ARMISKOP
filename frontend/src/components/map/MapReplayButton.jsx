import { useTurnReplayControls } from '../../context/TurnReplayContext';

// „Ponovi potez“ na traci mape (REQ-SW-1378). Prije prvog odigranog poteza u ovoj posjeti nema šta da se ponovi.
function MapReplayButton({ className }) {
  const controls = useTurnReplayControls();
  if (!controls) return null;
  return (
    <button type="button" className={className} disabled={!controls.canReplay} onClick={controls.replay}
      title={controls.canReplay ? 'Pusti još jednom promjene iz posljednjeg poteza' : 'Dostupno poslije poteza koji promijeni nešto na mapi'}>
      Ponovi potez
    </button>
  );
}

export default MapReplayButton;
