import { EmptyState } from '../ui';

// Povodi za rat (REQ-SW-371): odbijeni ultimatumi u posljednjih 12 poteza.
function CasusBelliList({ entries, names }) {
  if (!entries?.length) return <EmptyState title="Nema povoda za rat" message="Nema odbijenih ultimatuma u posljednjih 12 poteza." />;
  return (
    <ul className="diplomacy-list">
      {entries.map((entry) => (
        <li key={`${entry.holderStateId}:${entry.againstStateId}:${entry.turnNumber}`} className="diplomacy-item kind-ultimatum">
          <div>
            <strong>{names.get(entry.holderStateId)} protiv {names.get(entry.againstStateId)}</strong>
            <span className="ui-muted">Potez {entry.turnNumber}: {entry.reason}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default CasusBelliList;
