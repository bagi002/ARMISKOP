import { GameButton } from '../ui';

// Izdanje otvoreno direktnim linkom (?turn=) koje nije među rezultatima filtera ostaje otvoreno, uz objašnjenje
// i prelaz na prvi rezultat (REQ-SW-1196).
function ChronicleOutsideFilterNote({ turnNumber, firstTurn, onSelect }) {
  return (
    <div className="chronicle-outside-filter" role="status">
      <p>Izdanje br. {turnNumber} nije među rezultatima izabranih filtera. Ostaje otvoreno po tvom izboru.</p>
      {firstTurn !== null ? (
        <GameButton size="small" variant="ghost" onClick={() => onSelect(firstTurn)}>Otvori prvi rezultat</GameButton>
      ) : null}
    </div>
  );
}

export default ChronicleOutsideFilterNote;
