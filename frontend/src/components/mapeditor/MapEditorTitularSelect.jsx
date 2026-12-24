import { KIND_LABELS } from '../../utils/mapEditorDeskUi';
import { setTitular } from '../../utils/mapNationalityDraftUi';

// Titularna nacionalnost jedne države, konfederacije ili članice (REQ-SW-644).
function MapEditorTitularSelect({ draft, target, label = null }) {
  const { scenario, setScenario } = draft;
  return (
    <label className="me-nation-titular">
      {label ? <span>{label}</span> : <span>{target.name} <small className="muted-text">{KIND_LABELS[target.kind]}</small></span>}
      <select className="me-nation-select" value={scenario.stateNationalities?.[target.name] ?? ''}
        onChange={(event) => setScenario((current) => setTitular(current, target.name, event.target.value))}>
        <option value="">Izaberi...</option>
        {(scenario.nationalities ?? []).map((entry) => <option key={entry.id} value={entry.id}>{entry.name || entry.id}</option>)}
      </select>
    </label>
  );
}

export default MapEditorTitularSelect;
