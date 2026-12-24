import useDraftStateRemoval from '../../hooks/useDraftStateRemoval';
import { describeStateRow, pickKey, pickedStateIndex } from '../../utils/mapEditorDeskUi';
import { isCreationStateDraftMeaningful } from '../../utils/simulationCreationUi';
import StateFieldset from '../StateFieldset';
import MapEditorGeographyNote from './MapEditorGeographyNote';

// Korak Države u Komandnom stolu (REQ-SW-1461): sve države nacrta u jednoj tabeli, a obrazac desno uređuje izabranu.
function MapEditorStatesDesk({ draft, pick, onPick }) {
  const removeState = useDraftStateRemoval(draft);
  const selected = Math.min(pickedStateIndex(pick), draft.states.length - 1);
  const submittedAt = (index) => draft.statesForSubmit[draft.states.slice(0, index).filter(isCreationStateDraftMeaningful).length];
  const rows = draft.states.map((state, index) => describeStateRow(state, index, isCreationStateDraftMeaningful(state) ? submittedAt(index) : null));
  const remove = async (index) => {
    if (await removeState(index)) onPick(pickKey(Math.max(0, index - 1)));
  };

  return (
    <div className="ks-me-states">
      <section className="ks-plate ks-me-list" aria-label="Države na mapi">
        <div className="ks-me-row is-head" aria-hidden="true">
          <span>#</span><span>Država</span><span>Tip</span><span>Početni budžet</span><span>Teritorija</span><span>Podaci</span>
        </div>
        <ul>
          {rows.map((row, index) => (
            <li key={row.key}>
              <button type="button" className="ks-me-row" aria-pressed={index === selected} onClick={() => onPick(row.key)}>
                <span>{index + 1}</span>
                <strong title={row.name}>{row.name}</strong>
                <span>{row.isEmpty ? '—' : row.type}</span>
                <span className="is-number">{row.budget}</span>
                <span className="is-number">{row.territory}</span>
                <span className={row.isIncomplete ? 'is-missing' : undefined}>{row.status}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="ui-muted">Novo polje se pojavljuje automatski nakon popunjavanja prethodne države.</p>
      </section>
      <section className="ks-plate ks-me-detail" aria-label="Izabrana država">
        <MapEditorGeographyNote draft={draft} />
        <StateFieldset key={selected} index={selected} stateDraft={draft.states[selected]} onChange={draft.changeState}
          onDelete={remove} canDelete={draft.states.length > 1} />
      </section>
    </div>
  );
}

export default MapEditorStatesDesk;
