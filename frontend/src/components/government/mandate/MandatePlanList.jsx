// Lista radnji, preskocenog i napomena (pregled sledeceg poteza ili izvjestaj proslog) (REQ-SW-401, REQ-SW-409).
function entryText(entry) {
  return typeof entry === 'string' ? entry : entry?.text ?? '';
}

function MandatePlanList({ actions = [], skipped = [], notes = [], emptyText }) {
  if (!actions.length && !skipped.length && !notes.length) return <p className="dir-hint">{emptyText}</p>;
  return (
    <ul className="general-plan-list">
      {actions.map((entry, index) => <li key={`a${index}`} className="is-action">{entryText(entry)}</li>)}
      {skipped.map((entry, index) => <li key={`s${index}`} className="is-skipped">{entryText(entry)}</li>)}
      {notes.map((entry, index) => <li key={`n${index}`} className="is-note">{entryText(entry)}</li>)}
    </ul>
  );
}

export default MandatePlanList;
