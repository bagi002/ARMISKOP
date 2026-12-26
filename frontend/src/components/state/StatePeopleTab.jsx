import { useLocation, useSearchParams } from 'react-router-dom';
import { withReturnPath } from '../../utils/cityReturnPath';
import { describeCityUniversity } from '../../utils/peopleCityUi';
import { resolveDeltaText, unemploymentTone } from '../../utils/peopleCitiesTable';
import { CONFEDERATION_PAYER, CONFEDERATION_PAYER_PARAM, useCityLink } from '../../context/ConfederationViewContext';
import { buildStateTrends } from '../../utils/stateTrendsUi';
import StatePeopleCityPanel from './StatePeopleCityPanel';
import StatePeopleDesk from './StatePeopleDesk';

// Narod: pokazatelji, odluke o obrazovanju, stanovništvo, gradovi i obrazovni izvještaj.
function StatePeopleTab({ simulationId, record, statistics }) {
  const { pathname } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { state, nationalities, education, cities = [] } = record;
  const { cityHref, canOpenCity } = useCityLink();
  const cityId = searchParams.get('universityCity');
  const available = cities.filter((city) => !city.isOccupied && canOpenCity(city.stateId));
  // Na Komandnom stolu bira se svaki grad: okupiran pokazuje zašto gradnja nije moguća (REQ-SW-1457).
  const selected = cities.find((city) => String(city.id) === cityId) ?? available[0] ?? cities[0];
  const canOpenSelected = Boolean(selected) && canOpenCity(selected.stateId);
  const risk = education?.gdp?.isRisk || education?.knowledge?.isRisk;
  const trends = buildStateTrends({ statistics, record }).filter((tile) => !['armyPoints', 'infrastructureAvg'].includes(tile.key));
  const returnSearch = new URLSearchParams(searchParams);
  returnSearch.set('tab', 'people');
  if (selected) returnSearch.set('universityCity', selected.id);
  const returnTo = `${pathname}?${returnSearch}`;
  const path = canOpenSelected ? withReturnPath(cityHref(simulationId, selected.id, selected.stateId), returnTo) : '';

  const selectCity = (nextCityId) => {
    const next = new URLSearchParams(searchParams);
    next.set('universityCity', nextCityId);
    setSearchParams(next, { replace: true });
  };

  const isPaidByConfederation = path.includes(`${CONFEDERATION_PAYER_PARAM}=${CONFEDERATION_PAYER}`);
  const cityPanel = selected ? (
    <StatePeopleCityPanel
      city={selected}
      path={path}
      university={describeCityUniversity({
        city: selected, path, canOpen: canOpenSelected, state, isStatePaying: !isPaidByConfederation || Boolean(state.members?.length)
      })}
      unemploymentTone={unemploymentTone(selected.unemploymentPercent)}
      delta={resolveDeltaText(selected.lastChange)}
    />
  ) : <p className="ks-tone-quiet">Država nema grad.</p>;
  return (
    <StatePeopleDesk
      simulationId={simulationId}
      state={state}
      nationalities={nationalities}
      education={education}
      cities={cities}
      trends={trends}
      risk={risk}
      cityPanel={cityPanel}
      cityHref={cityHref}
      canOpenCity={canOpenCity}
      returnTo={returnTo}
      selectedCityId={selected?.id}
      onSelectCity={selectCity}
    />
  );
}

export default StatePeopleTab;
