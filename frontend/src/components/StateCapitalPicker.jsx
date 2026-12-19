import { useState } from 'react';
import { formatPopulation } from '../utils/cityEconomyUi';
import { GameButton } from './ui';


function StateCapitalPicker({ cities, isBusy, onChange }) {
  const currentCapital = cities.find((city) => city.isCapital) ?? null;
  const [selectedId, setSelectedId] = useState(String(currentCapital?.id ?? ''));
  const selectedCity = cities.find((city) => String(city.id) === selectedId) ?? null;
  const canSubmit = Boolean(selectedCity) && !selectedCity.isCapital && !selectedCity.isOccupied && !isBusy;

  const submit = (event) => {
    event.preventDefault();
    if (canSubmit) onChange(selectedCity);
  };

  return (
    <form className="state-capital-picker" onSubmit={submit}>
      <label htmlFor="state-capital-select">
        <span className="ui-muted">Glavni grad</span>
        <select
          id="state-capital-select"
          value={selectedId}
          onChange={(event) => setSelectedId(event.target.value)}
          disabled={isBusy}
        >
          {currentCapital ? null : <option value="">Izaberi grad</option>}
          {cities.map((city) => (
            <option key={city.id} value={city.id} disabled={city.isOccupied && !city.isCapital}>
              {`${city.isCapital ? '★ ' : ''}${city.name} (${formatPopulation(city.population)})${city.isOccupied ? ' - okupiran' : ''}`}
            </option>
          ))}
        </select>
      </label>
      <GameButton variant="primary" type="submit" disabled={!canSubmit}>
        {isBusy ? 'Čuvanje...' : 'Promijeni glavni grad'}
      </GameButton>
    </form>
  );
}

export default StateCapitalPicker;
