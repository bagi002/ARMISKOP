import CreationCitiesMap from './map/CreationCitiesMap';
import { formatPopulation } from '../utils/cityEconomyUi';
import { nameKey } from '../utils/economyEngine.js';
import { canRemoveLastCity } from '../utils/simulationCreationCitiesUi';
import { GameButton } from './ui';


function CreateSimulationCitiesStep({
  plans,
  cityNames,
  cityMarkers,
  editor,
  onCityNameChange,
  onCityMove,
  onCityPositionReset,
  onAllCityPositionsReset,
  onCityAdd = null,
  onCityRemove = null
}) {
  const colorOf = (key) => editor.state.colors[key] ?? '#6b7a74';
  const nameOf = (key) => plans.find((plan) => plan.key === key)?.name ?? '';
  const movedIds = new Set(cityMarkers.filter((marker) => marker.isMoved).map((marker) => marker.id));
  const totalCities = plans.reduce((sum, plan) => sum + plan.cities.length, 0);
  const totalPopulation = plans.reduce((sum, plan) => sum + plan.cities.reduce((cities, city) => cities + city.population, 0), 0);
  const nameCounts = new Map();
  plans.forEach((plan) => plan.cities.forEach((city) => nameCounts.set(nameKey(city.name), (nameCounts.get(nameKey(city.name)) ?? 0) + 1)));
  const isDuplicate = (city) => nameCounts.get(nameKey(city.name)) > 1;

  return (
    <div className="creation-cities-step">
      <div className="creation-cities-list">
        <p className="ui-muted">
          Broj gradova i početni broj stanovnika određuju se automatski iz veličine države{onCityAdd ? ' (gradove možeš i dodati, do 40 po državi)' : ''}. Unesi imena (prazno polje
          dobija podrazumijevano ime; dva grada ne mogu imati isto ime), a položaj grada promijeni prevlačenjem na mapi. Ukupno {totalCities} gradova i{' '}
          {formatPopulation(totalPopulation)} stanovnika.
        </p>
        {movedIds.size > 0 ? (
          <GameButton onClick={onAllCityPositionsReset}>
            Vrati automatske položaje ({movedIds.size})
          </GameButton>
        ) : null}
        {plans.map((plan) => (
          <fieldset key={plan.key} className="creation-city-state">
            <legend>
              <span className="map-legend-swatch" style={{ background: colorOf(plan.key) }} />
              {plan.name}
              <span className="ui-muted">
                {plan.cities.length} {plan.cities.length === 1 ? 'grad' : 'gradova'} ·{' '}
                {formatPopulation(plan.cities.reduce((sum, city) => sum + city.population, 0))} stanovnika
              </span>
            </legend>
            {plan.cities.map((city) => (
              <div key={city.index} className="creation-city-row">
                <span className={`city-rank-badge ${city.isCapital ? 'capital' : ''}`}>
                  {city.isCapital ? 'Glavni grad' : `Grad ${city.index + 1}`}
                </span>
                <input
                  type="text"
                  maxLength={60}
                  aria-label={`Ime: ${city.name}`}
                  aria-invalid={isDuplicate(city)}
                  title={isDuplicate(city) ? 'Ovo ime već ima drugi grad' : undefined}
                  value={cityNames[plan.key]?.[city.index] ?? ''}
                  placeholder={city.name}
                  onChange={(event) => onCityNameChange(plan.key, city.index, event.target.value)}
                />
                <span className="muted-text creation-city-population">{formatPopulation(city.population)} st.</span>
                {movedIds.has(`${plan.key}-${city.index}`) ? (
                  <button
                    type="button"
                    className="creation-city-reset"
                    title="Vrati automatski položaj"
                    onClick={() => onCityPositionReset(plan.key, city.index)}
                  >
                    Pomjeren ↺
                  </button>
                ) : null}
              </div>
            ))}
            {onCityAdd ? (
              <div className="creation-city-actions">
                <GameButton onClick={() => onCityAdd(plan)} disabled={plan.cities.length >= plan.maxCount}>Dodaj grad</GameButton>
                {canRemoveLastCity(plan) ? (
                  <GameButton onClick={() => onCityRemove(plan)}>Ukloni zadnji grad</GameButton>
                ) : null}
              </div>
            ) : null}
          </fieldset>
        ))}
      </div>
      <CreationCitiesMap
        result={editor.result}
        colorOf={colorOf}
        nameOf={nameOf}
        cityMarkers={cityMarkers}
        onCityMove={onCityMove}
      />
    </div>
  );
}

export default CreateSimulationCitiesStep;
