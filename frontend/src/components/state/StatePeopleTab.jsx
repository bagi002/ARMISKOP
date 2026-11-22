import { useState } from 'react';
import { useCityLink } from '../../context/ConfederationViewContext';
import { buildStateTrends } from '../../utils/stateTrendsUi';
import { GameButton, GamePanel, StatTile, EmptyState, Chip } from '../ui';
import StateEducationCard from '../education/StateEducationCard';
import { StatePeoplePanel } from './StateSidePanels';

// Narod: pokazatelji, odluke o obrazovanju, stanovnistvo i obrazovni izvjestaj.
function StatePeopleTab({ simulationId, record, statistics }) {
  const { state, nationalities, education, cities = [] } = record;
  const { cityHref, canOpenCity } = useCityLink();
  const [cityId, setCityId] = useState('');
  const available = cities.filter((city) => !city.isOccupied && canOpenCity(city.stateId));
  const selected = available.find((city) => String(city.id) === cityId) ?? available[0];
  const risk = education?.gdp?.isRisk || education?.knowledge?.isRisk;
  const trends = buildStateTrends({ statistics, record }).filter((tile) => tile.key !== 'armyPoints');
  const path = selected ? cityHref(simulationId, selected.id) : '';
  return (
    <div className="sc-stack">
      <div className="state-section-metrics">
        {trends.map((tile) => <StatTile key={tile.key} label={tile.label} value={tile.value} hint={tile.hint} trend={tile.direction} />)}
      </div>
      <GamePanel chamfered={false} eyebrow="Odluke" title="Obrazovanje i odliv mozgova" accent={risk ? 'red' : 'none'}>
        <div className="state-section-actions">
          <Chip tone={risk ? 'red' : 'green'}>{risk ? 'Rizik odliva mozgova' : 'Nema upozorenja na odliv'}</Chip>
          <span>Univerziteti: <strong>{education?.universityCount ?? 0}</strong></span>
        </div>
        <p className="ui-muted">{risk ? 'Inzenjeri mogu otici u bogatije ili obrazovanije drzave. ' : ''}
          Univerzitet se gradi na stranici izabranog grada, gdje su prikazani cijena i budzet obrazovanja.</p>
        {available.length ? <div className="state-section-actions">
          <label>Grad za univerzitet <select value={selected.id} onChange={(event) => setCityId(event.target.value)}>
            {available.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
          </select></label>
          <GameButton to={`${path}${path.includes('?') ? '&' : '?'}tab=universities`}>Otvori univerzitet</GameButton>
        </div> : <EmptyState title="Nema dostupnog grada" message="Univerzitet se moze graditi u svom neokupiranom gradu." />}
      </GamePanel>
      <div className="state-section-columns" aria-label="Izvjestaj o narodu">
        <StatePeoplePanel simulationId={simulationId} state={state} nationalities={nationalities} gdp={education?.gdp} />
        <StateEducationCard simulationId={simulationId} stateId={state.id} education={education} />
      </div>
    </div>
  );
}

export default StatePeopleTab;
