import { KIN_REQUEST_LABELS } from '../../utils/kinRequestUi';
import { Chip } from '../ui';

// Posljednji zahtjevi stvorenim drzavama i njihov ishod (REQ-SW-914).
function KinRequestHistory({ history = [] }) {
  if (!history.length) return null;
  return (
    <>
      <h4>Ranije trazeno</h4>
      <ul className="kin-list">
        {history.map((entry) => (
          <li key={entry.id}>
            <span>Potez {entry.turnNumber} · {KIN_REQUEST_LABELS[entry.kind] ?? entry.kind}: {entry.reason}</span>
            <Chip tone={entry.accepted ? 'green' : 'red'}>{entry.accepted ? 'Prihvaceno' : 'Odbijeno'}</Chip>
          </li>
        ))}
      </ul>
    </>
  );
}

export default KinRequestHistory;
