import { findMandateOption } from '../../../utils/governmentEngine';
import { describeChangeActor, describeChangeLine } from '../../../utils/mandateUi';

// Istorija izmjena mandata funkcije (REQ-SW-375): ko, kada i sta.
function MandateHistory({ changes }) {
  if (!changes?.length) return <p className="dir-hint">Mandat jos nije mijenjan.</p>;
  return (
    <ul className="mandate-history">
      {changes.map((change) => (
        <li key={change.id}>
          <span className="mandate-history-meta">Potez {change.turnNumber} · {describeChangeActor(change)}</span>
          <span>
            {change.optionKey ? <strong>{findMandateOption(change.optionKey)?.label ?? change.optionKey}: </strong> : null}
            {describeChangeLine(change)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default MandateHistory;
