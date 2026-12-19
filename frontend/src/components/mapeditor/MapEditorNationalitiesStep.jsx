import { listScenarioTargets } from '../../utils/mapScenarioDraftUi';
import {
  addNationality, changeNationality, fillMissingTitular, isNationalityUsed, removeNationality, setTitular
} from '../../utils/mapNationalityDraftUi';
import { GameButton } from '../ui';
import MapEditorNationalityCities from './MapEditorNationalityCities';

const KIND_LABELS = { confederation: 'Konfederacija', member: 'Članica', state: 'Država' };

// Korak Nacionalnosti (REQ-SW-644): katalog, titularna svake drzave i procenti po gradu.
function MapEditorNationalitiesStep({ draft }) {
  const { scenario, setScenario, statesForSubmit, cityNationalities } = draft;
  const catalog = scenario.nationalities ?? [];
  const targets = listScenarioTargets(statesForSubmit);
  return (
    <div className="me-scenario me-nations">
      <header className="me-scenario-intro">
        <h3>Nacionalnosti</h3>
        <p className="muted-text">
          Katalog se slika u partiju i tokom igre se ne siri. Svaka država, i konfederacija, ima jednu titularnu
          nacionalnost; bez toga mapa može da se sačuva, ali partija ne može početi.
        </p>
        {draft.startProblem ? <p className="form-message error" role="status">{draft.startProblem}</p> : null}
        {draft.nationalityProblem ? <p className="form-message error" role="alert">{draft.nationalityProblem}</p> : null}
      </header>

      <section aria-label="Katalog nacionalnosti">
        <h4>Katalog</h4>
        {catalog.map((entry) => {
          const used = isNationalityUsed(cityNationalities, entry.id);
          return (
            <div key={entry.id} className="me-nation-row">
              <input type="color" aria-label={`Boja: ${entry.name}`} value={entry.color ?? '#6b7a90'}
                onChange={(event) => setScenario((current) => changeNationality(current, entry.id, 'color', event.target.value))} />
              <input className="me-nation-name" value={entry.name} maxLength={60} placeholder="Naziv nacionalnosti" aria-label="Naziv nacionalnosti"
                onChange={(event) => setScenario((current) => changeNationality(current, entry.id, 'name', event.target.value))} />
              <GameButton size="small" variant="ghost" disabled={used} title={used ? 'Prvo je ukloni iz procenata gradova.' : undefined}
                onClick={() => setScenario((current) => removeNationality(current, entry.id))}>Ukloni</GameButton>
            </div>
          );
        })}
        <div className="me-nation-actions">
          <GameButton size="small" onClick={() => setScenario((current) => addNationality(current))}>Dodaj nacionalnost</GameButton>
          <GameButton size="small" variant="ghost" onClick={() => setScenario((current) => fillMissingTitular(current, statesForSubmit))}>
            Napravi po državi gdje nedostaje
          </GameButton>
        </div>
      </section>

      <section aria-label="Titularne nacionalnosti">
        <h4>Titularna po državi</h4>
        {targets.map((target) => (
          <label key={`${target.stateIndex}-${target.memberIndex ?? 'top'}`} className="me-nation-titular">
            <span>{target.name} <small className="muted-text">{KIND_LABELS[target.kind]}</small></span>
            <select className="me-nation-select" value={scenario.stateNationalities?.[target.name] ?? ''}
              onChange={(event) => setScenario((current) => setTitular(current, target.name, event.target.value))}>
              <option value="">Izaberi...</option>
              {catalog.map((entry) => <option key={entry.id} value={entry.id}>{entry.name || entry.id}</option>)}
            </select>
          </label>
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
