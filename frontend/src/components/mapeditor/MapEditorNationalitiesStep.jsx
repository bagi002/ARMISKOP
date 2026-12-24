import { listScenarioTargets } from '../../utils/mapScenarioDraftUi';
import MapEditorNationCatalog from './MapEditorNationCatalog';
import MapEditorNationalityCities from './MapEditorNationalityCities';
import MapEditorNationProblems from './MapEditorNationProblems';
import MapEditorTitularSelect from './MapEditorTitularSelect';

// Korak Nacionalnosti (REQ-SW-644): katalog, titularna svake drzave i procenti po gradu.
function MapEditorNationalitiesStep({ draft }) {
  return (
    <div className="me-scenario me-nations">
      <header className="me-scenario-intro">
        <h3>Nacionalnosti</h3>
        <MapEditorNationProblems draft={draft} />
      </header>

      <section aria-label="Katalog nacionalnosti">
        <h4>Katalog</h4>
        <MapEditorNationCatalog draft={draft} />
      </section>

      <section aria-label="Titularne nacionalnosti">
        <h4>Titularna po državi</h4>
        {listScenarioTargets(draft.statesForSubmit).map((target) => (
          <MapEditorTitularSelect key={`${target.stateIndex}-${target.memberIndex ?? 'top'}`} draft={draft} target={target} />
        ))}
      </section>

      <section aria-label="Nacionalnosti gradova">
        <h4>Gradovi</h4>
        <MapEditorNationalityCities draft={draft} />
      </section>
    </div>
  );
}

export default MapEditorNationalitiesStep;
