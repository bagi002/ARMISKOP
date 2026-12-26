import { editionDateLabel } from '../../utils/chronicleUi';
import { GameButton } from '../ui';

// Traka čitača u okviru igre (REQ-SW-1081): koje je izdanje otvoreno i prelaz na novije ili starije izdanje iz arhive.
function ChronicleReaderBar({ edition, selectedTurn, newer, older, onSelect, onRead, onFullScreen, onArchive, followFilters }) {
  return (
    <div className="chronicle-reader-bar">
      <p className="chronicle-reader-title" aria-live="polite">
        {edition ? `Izdanje br. ${edition.turnNumber} · ${editionDateLabel(edition)}` : `Izdanje br. ${selectedTurn ?? '—'}`}
      </p>
      <div className="chronicle-reader-actions">
        <GameButton size="small" variant="ghost" onClick={onArchive}>Na izdanja</GameButton>
        {followFilters ? <GameButton size="small" variant="ghost" onClick={followFilters}>Prati filter</GameButton> : null}
        <GameButton size="small" variant="ghost" disabled={newer === null} onClick={() => onSelect(newer)}>Novije izdanje</GameButton>
        <GameButton size="small" variant="ghost" disabled={older === null} onClick={() => onSelect(older)}>Starije izdanje</GameButton>
        {onFullScreen ? <GameButton size="small" variant="ghost" onClick={onFullScreen}>Preko cijelog ekrana</GameButton> : null}
        {onRead ? <GameButton size="small" onClick={onRead}>Čitaj izdanje</GameButton> : null}
      </div>
    </div>
  );
}

export default ChronicleReaderBar;
