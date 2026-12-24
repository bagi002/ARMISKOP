import { buildStatePicks, describeTitular, resolvePick } from '../../utils/mapEditorDeskUi';
import MapEditorNationCatalog from './MapEditorNationCatalog';
import MapEditorNationalityCities from './MapEditorNationalityCities';
import MapEditorNationProblems from './MapEditorNationProblems';
import MapEditorStatePicker from './MapEditorStatePicker';
import MapEditorTitularSelect from './MapEditorTitularSelect';

// Korak Nacionalnosti u Komandnom stolu (REQ-SW-1461): lijevo države sa titularnom, u sredini izabrana država i njeni
// gradovi, desno katalog cijele mape.
function MapEditorNationalitiesDesk({ draft, pick, onPick }) {
  const picks = buildStatePicks(draft.states, draft.statesForSubmit);
  const selected = resolvePick(picks, pick);
  return (
    <div className="ks-me-desk is-nations">
      <MapEditorStatePicker picks={picks} selected={selected} onSelect={onPick} draft={draft} label="Titularna po državi"
        factOf={(entry) => describeTitular(draft.scenario, entry)} />
      <section className="ks-plate ks-me-detail me-nations" aria-label="Nacionalnosti gradova">
        {selected ? (
          <>
            <header className="ks-me-plate-head"><h3>{selected.name}</h3><span className="ui-muted">{selected.kindLabel}</span></header>
            <MapEditorTitularSelect draft={draft} target={selected} label="Titularna nacionalnost" />
            <h4>Gradovi</h4>
            <MapEditorNationalityCities key={selected.key} draft={draft} mapKeys={selected.mapKeys} />
          </>
        ) : <p className="ui-muted">Prvo unesi države u koraku Države.</p>}
      </section>
      <section className="ks-plate ks-me-detail me-nations" aria-label="Katalog nacionalnosti">
        <header className="ks-me-plate-head"><h3>Katalog</h3></header>
        <MapEditorNationProblems draft={draft} />
        <MapEditorNationCatalog draft={draft} />
      </section>
    </div>
  );
}

export default MapEditorNationalitiesDesk;
