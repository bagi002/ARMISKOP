import { useLocation, useSearchParams } from 'react-router-dom';
import { withReturnPath } from '../../utils/cityReturnPath';
import { formatPopulation } from '../../utils/cityEconomyUi';
import { useCityLink } from '../../context/ConfederationViewContext';
import { buildStateTrends } from '../../utils/stateTrendsUi';
import { GameButton, GamePanel, StatTile, EmptyState, Chip } from '../ui';
import StateEducationCard from '../education/StateEducationCard';
import StatePeopleDesk from './StatePeopleDesk';
import { StatePeoplePanel } from './StateSidePanels';

function formatUniversityOption(city) {
  const count = Number(city.universityCount) || 0;
  const uniLabel = count > 0 ? `${count} univ.` : 'bez univ.';
  return `${city.name} (${uniLabel} · ${formatPopulation(city.population ?? 0)})`;
}

// Narod: pokazatelji, odluke o obrazovanju, stanovništvo, gradovi i obrazovni izvještaj.
function StatePeopleTab({ simulationId, record, statistics, desk = false }) {
  const { pathname } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { state, nationalities, education, cities = [] } = record;
  const { cityHref, canOpenCity } = useCityLink();
  const cityId = searchParams.get('universityCity');
  const available = cities.filter((city) => !city.isOccupied && canOpenCity(city.stateId));
  const selected = available.find((city) => String(city.id) === cityId) ?? available[0];
  const risk = education?.gdp?.isRisk || education?.knowledge?.isRisk;
  const trends = buildStateTrends({ statistics, record }).filter((tile) => tile.key !== 'armyPoints');
  const returnSearch = new URLSearchParams(searchParams);
  returnSearch.set('tab', 'people');
  if (selected) returnSearch.set('universityCity', selected.id);
  const returnTo = `${pathname}?${returnSearch}`;
  const path = selected ? withReturnPath(cityHref(simulationId, selected.id, selected.stateId), returnTo) : '';

  const selectUniversityCity = (nextCityId) => {
    const next = new URLSearchParams(searchParams);
    next.set('universityCity', nextCityId);
    setSearchParams(next, { replace: true });
  };

  const universityAction = available.length ? (
    <div className={desk ? 'ks-people-university' : 'state-section-actions'}>
      <label>Grad za univerzitet <select value={selected.id} onChange={(event) => selectUniversityCity(event.target.value)}>
        {available.map((city) => (
          <option key={city.id} value={city.id}>{desk ? formatUniversityOption(city) : city.name}</option>
        ))}
      </select></label>
      <GameButton variant={desk ? 'primary' : undefined} to={`${path}${path.includes('?') ? '&' : '?'}tab=universities`}>Otvori univerzitet</GameButton>
    </div>
  ) : desk ? <p className="ks-tone-quiet">Nema dostupnog neokupiranog grada za univerzitet.</p>
    : <EmptyState title="Nema dostupnog grada" message="Za univerzitet je potreban neokupiran grad kojem imaš pristup." />;

  if (desk) {
    return (
      <StatePeopleDesk
        simulationId={simulationId}
        state={state}
        nationalities={nationalities}
        education={education}
        cities={cities}
        trends={trends}
        risk={risk}
        universityAction={universityAction}
        cityHref={cityHref}
        canOpenCity={canOpenCity}
        returnTo={returnTo}
        selectedUniversityCityId={selected?.id}
        onSelectUniversityCity={selectUniversityCity}
      />
    );
  }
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
        <p className="ui-muted">{risk ? 'Inženjeri mogu otići u bogatije ili obrazovanije države. ' : ''}
          Univerzitet se gradi na stranici izabranog grada, gdje su prikazani cijena i budžet obrazovanja.</p>
        {universityAction}
      </GamePanel>
      <div className="state-section-columns" aria-label="Izvještaj o narodu">
        <StatePeoplePanel simulationId={simulationId} state={state} nationalities={nationalities} gdp={education?.gdp} />
        <StateEducationCard simulationId={simulationId} stateId={state.id} education={education} />
      </div>
    </div>
  );
}

export default StatePeopleTab;
