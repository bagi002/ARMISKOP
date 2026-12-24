import { MAX_GOALS_PER_STATE } from '../../../../shared/government/nationalGoalPolicy.js';
import { addGoalBand, describeBandYears, listGoalBands, removeGoalBand, updateGoalBand } from '../../utils/mapScenarioGoalsUi';
import { listScenarioStateNames } from '../../utils/mapScenarioDraftUi';
import { Chip, GameButton } from '../ui';
import MapEditorGoalList from './MapEditorGoalList';

const readYear = (value) => (value === '' ? null : Number(value));

// Nacionalni AI ciljevi drzave/clanice (REQ-SW-687) i raspored po godinama (REQ-SW-704).
function MapEditorScenarioGoalsCard({ target, draft, scenario, onScenarioChange, title = target.name }) {
  const bands = listGoalBands(scenario, target.name);
  const stateNames = listScenarioStateNames(draft.statesForSubmit).filter((name) => name !== target.name);
  const cityHint = collectCityNames(draft, target.name).slice(0, 3).join(', ') || 'Ime grada';
  const shared = { stateName: target.name, scenario, onScenarioChange, stateNames, cityHint };

  return (
    <article className="me-scenario-card me-goals-card">
      <header className="me-scenario-card-head">
        <div>
          <h3>{title}</h3>
          <p className="ui-muted">Najviše {MAX_GOALS_PER_STATE} cilja po periodu. Vide ih urednik i GM; igrači ne.</p>
        </div>
        {bands.length ? <Chip tone="gold">Raspored: {bands.length} perioda</Chip> : null}
      </header>

      <section className="me-goal-section">
        <h4>{bands.length ? 'Ciljevi van rasporeda' : 'Ciljevi'}</h4>
        {bands.length ? <p className="ui-muted">Važe samo ako nijedan period ne pokriva godinu.</p> : null}
        <MapEditorGoalList {...shared} emptyText="Nema ciljeva." />
      </section>

      <section className="me-goal-section">
        <h4>Raspored po godinama</h4>
        <p className="ui-muted">Svaki period zamjenjuje ciljeve AI države od te godine (npr. težnja ka nezavisnosti od 1980).</p>
        {bands.map((band, index) => (
          <div key={`band-${index}`} className="me-goal-band">
            <div className="me-goal-band-head">
              <strong>{describeBandYears(band)}</strong>
              <label className="me-field">
                Od godine
                <input type="number" value={band.fromYear ?? ''} onChange={(event) => onScenarioChange(updateGoalBand(scenario, target.name, index, { fromYear: readYear(event.target.value) }))} />
              </label>
              <label className="me-field">
                Do godine
                <input type="number" value={band.toYear ?? ''} placeholder="bez kraja"
                  onChange={(event) => onScenarioChange(updateGoalBand(scenario, target.name, index, { toYear: readYear(event.target.value) }))} />
              </label>
              <label className="me-field me-goal-wide">
                Napomena
                <input type="text" maxLength={160} value={band.note ?? ''} onChange={(event) => onScenarioChange(updateGoalBand(scenario, target.name, index, { note: event.target.value }))} />
              </label>
              <GameButton size="small" variant="danger" onClick={() => onScenarioChange(removeGoalBand(scenario, target.name, index))}>Ukloni period</GameButton>
            </div>
            <MapEditorGoalList {...shared} band={index} emptyText="Period bez ciljeva nije dozvoljen — dodaj bar jedan." />
          </div>
        ))}
        <GameButton size="small" onClick={() => onScenarioChange(addGoalBand(scenario, target.name, draft.startYear))}>Dodaj period</GameButton>
      </section>
    </article>
  );
}

function collectCityNames(draft, stateName) {
  const names = [];
  (draft.states ?? []).forEach((state) => {
    if (state.name === stateName) (state.cities ?? []).forEach((city) => names.push(city.name ?? city));
    (state.memberStates ?? []).forEach((member) => {
      if (member.name === stateName) (member.cities ?? []).forEach((city) => names.push(city.name ?? city));
    });
  });
  return names.filter(Boolean);
}

export default MapEditorScenarioGoalsCard;
