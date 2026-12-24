import { useLocation, useSearchParams } from 'react-router-dom';
import { withReturnPath } from '../../utils/cityReturnPath';
import { describeCityUniversity } from '../../utils/peopleCityUi';
import { resolveDeltaText, unemploymentTone } from '../../utils/peopleCitiesTable';
import { CONFEDERATION_PAYER, CONFEDERATION_PAYER_PARAM, useCityLink } from '../../context/ConfederationViewContext';
import { buildStateTrends } from '../../utils/stateTrendsUi';
import { GameButton, GamePanel, StatTile, EmptyState, Chip } from '../ui';
import StateEducationCard from '../education/StateEducationCard';
import StatePeopleCityPanel from './StatePeopleCityPanel';
import StatePeopleDesk from './StatePeopleDesk';
import { StatePeoplePanel } from './StateSidePanels';

// Narod: pokazatelji, odluke o obrazovanju, stanovništvo, gradovi i obrazovni izvještaj.
function StatePeopleTab({ simulationId, record, statistics, desk = false }) {
  const { pathname } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { state, nationalities, education, cities = [] } = record;
  const { cityHref, canOpenCity } = useCityLink();
  const cityId = searchParams.get('universityCity');
  const available = cities.filter((city) => !city.isOccupied && canOpenCity(city.stateId));
  // Na Komandnom stolu bira se svaki grad: okupiran pokazuje zašto gradnja nije moguća (REQ-SW-1457).
  const selected = (desk ? cities : available).find((city) => String(city.id) === cityId) ?? available[0] ?? (desk ? cities[0] : undefined);
  const canOpenSelected = Boolean(selected) && canOpenCity(selected.stateId);
  const risk = education?.gdp?.isRisk || education?.knowledge?.isRisk;
  const trends = buildStateTrends({ statistics, record }).filter((tile) => tile.key !== 'armyPoints');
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

  const universityAction = available.length ? (
    <div className="state-section-actions">
      <label>Grad za univerzitet <select value={selected.id} onChange={(event) => selectCity(event.target.value)}>
        {available.map((city) => (
          <option key={city.id} value={city.id}>{city.name}</option>
        ))}
      </select></label>
      <GameButton to={`${path}${path.includes('?') ? '&' : '?'}tab=universities`}>Otvori univerzitet</GameButton>
    </div>
  ) : <EmptyState title="Nema dostupnog grada" message="Za univerzitet je potreban neokupiran grad kojem imaš pristup." />;

  if (desk) {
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
