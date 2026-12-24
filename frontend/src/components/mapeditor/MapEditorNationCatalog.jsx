import {
  addNationality, changeNationality, fillMissingTitular, isNationalityUsed, removeNationality
} from '../../utils/mapNationalityDraftUi';
import { GameButton } from '../ui';

// Katalog nacionalnosti mape (REQ-SW-644): boja, naziv i uklanjanje; upotrijebljena u gradovima se ne uklanja.
function MapEditorNationCatalog({ draft }) {
  const { scenario, setScenario, statesForSubmit, cityNationalities } = draft;
  return (
    <>
      <div className="me-nation-rows">
        {(scenario.nationalities ?? []).map((entry) => {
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
      </div>
      <div className="me-nation-actions">
        <GameButton size="small" onClick={() => setScenario((current) => addNationality(current))}>Dodaj nacionalnost</GameButton>
        <GameButton size="small" variant="ghost" onClick={() => setScenario((current) => fillMissingTitular(current, statesForSubmit))}>
          Napravi po državi gdje nedostaje
        </GameButton>
      </div>
    </>
  );
}

export default MapEditorNationCatalog;
