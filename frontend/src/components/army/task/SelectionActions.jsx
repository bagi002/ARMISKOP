import { countColumns } from '../../../utils/armySelectionActionsUi';
import KomandaSymbol from '../../komanda/KomandaSymbol';

// Brze radnje izbora i „Još“ (REQ-SW-1417, REQ-SW-1469). Ispod je razlog prve zabranjene radnje.
function SelectionActions({ actions, isSaving, onRun, onMore }) {
  const blocked = actions.find(({ error, isQuiet }) => error && !isQuiet);
  return (
    <>
      <div className="ks-task-main" role="group" aria-label="Radnje za izbor" style={{ '--ks-stupci': countColumns(actions.length + 1) }}>
        {actions.map((entry) => (
          <button key={entry.key} type="button" data-action={entry.key} disabled={isSaving || Boolean(entry.error)} title={entry.error || entry.hint} onClick={() => onRun(entry)}>
            <KomandaSymbol name={entry.symbol} /><strong>{entry.label}</strong>{entry.note ? <small>{entry.note}</small> : null}
          </button>
        ))}
        <button type="button" className="is-more" title="Naoružanje, druga vojska, pretvaranje, ukidanje i ostale radnje" onClick={onMore}><KomandaSymbol name="jos" /><strong>Još</strong></button>
      </div>
      {blocked ? <p className="ks-task-blocked">{blocked.error}</p> : null}
    </>
  );
}

export default SelectionActions;
