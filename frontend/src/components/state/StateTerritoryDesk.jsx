import { useLocation, useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatEur, formatInfrastructure, formatPopulation } from '../../utils/cityEconomyUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { stateTerritoryReturnPath } from '../../utils/stateDeskUi';
import { GameButton, GamePanel, GameTabs, StatTile } from '../ui';
import SimulationFactoriesTable from '../SimulationFactoriesTable';
import StateCitiesActions from './StateCitiesActions';
import StateCitiesDirectory from './StateCitiesDirectory';
import StateDevelopmentActions from './StateDevelopmentActions';

function TerritoryIndicators({ record, isIndustry }) {
  const { state, cities, factories } = record;
  const sum = (key) => factories.reduce((total, factory) => total + Number(factory[key] ?? 0), 0);
  const declining = factories.filter((factory) => factory.dropsNextTurn).length;
  const infrastructure = cities.length ? cities.reduce((sum, city) => sum + Number(city.infrastructure), 0) / cities.length : null;
  return <div className="ks-territory-indicators">
    {isIndustry ? <>
      <StatTile label="Nivoi fabrika" value={formatRoundedNumber(sum('level'))} />
      <StatTile label="Radnici" value={formatPopulation(sum('workers'))} />
      <StatTile label="Prihod / potez" value={formatEur(sum('profit'))} />
      <StatTile label="Pada nivo" value={declining} tone={declining ? 'red' : 'neutral'} />
    </> : <>
      <StatTile label="Površina" value={`${formatRoundedNumber(state.territoryKm2 ?? 0)} km²`} />
      <StatTile label="Stanovnici" value={formatPopulation(state.population)} />
      <StatTile label="Prosječna infrastruktura" value={infrastructure === null ? '—' : formatInfrastructure(infrastructure)} />
      <StatTile label="Okupirani gradovi" value={cities.filter((city) => city.isOccupied).length} tone={state.occupiedCityCount ? 'red' : 'neutral'} />
    </>}
  </div>;
}

function TerritoryActions({ simulationId, record, manage, isIndustry, onOpenSection }) {
  const { state, factories } = record;
  const { ownsState } = useMultiplayer();
  const canDevelop = ownsState(state.id) && (state.canManage || state.canInvestMembers);
  return (
    <aside className="ks-plate ks-territory-brief">
      <h2>Stanje teritorije</h2>
      <div className="ks-territory-side-scroll">
        <TerritoryIndicators record={record} isIndustry={isIndustry} />
        {canDevelop && isIndustry && factories.length > 0
          ? <StateDevelopmentActions kind="factory" {...record} {...manage} /> : null}
        {canDevelop && !isIndustry && (!state.isExile || record.cities.length > 0)
          ? <StateCitiesActions simulationId={simulationId} record={record} manage={manage} desk /> : null}
        {state.isExile ? <p>Država nema teritoriju. Mogućnosti povratka su u prikazu Ustanak.</p> : null}
      </div>
      <div className="ks-territory-links">
        <GameButton size="small" onClick={() => onOpenSection('people')}>Stanovništvo i obrazovanje</GameButton>
        {state.isExile && state.canManage
          ? <GameButton size="small" variant="primary" onClick={() => onOpenSection('uprising')}>Otvori Ustanak</GameButton> : null}
      </div>
    </aside>
  );
}

function StateTerritoryDesk({ simulationId, record, manage, activeKey, onOpenSection }) {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const { state, cities, factories } = record;
  const isIndustry = activeKey === 'factories';
  const tabs = [
    { key: 'cities', label: 'Gradovi', badge: cities.length },
    { key: 'factories', label: 'Fabrike', badge: factories.length }
  ];
  const factoryReturn = (factory) => stateTerritoryReturnPath(pathname, params, 'factories', { factory: factory.id });
  return (
    <div className="ks-state-work ks-state-territory">
      <section className="ks-plate ks-territory-registry" aria-labelledby="state-territory-title">
        <header>
          <h2 id="state-territory-title">Teritorija</h2>
          <GameTabs tabs={tabs} activeKey={activeKey} onChange={onOpenSection} label="Registar teritorije" asFilter />
        </header>
        {isIndustry
          ? <SimulationFactoriesTable simulationId={simulationId} factories={factories}
              showState={state.isConfederation} returnTo={factoryReturn} scoped highlightId={params.get('factory')}
              emptyText="Fabrike se grade u dosijeu grada." />
          : <StateCitiesDirectory simulationId={simulationId} cities={cities}
              showState={state.isConfederation} state={state} onChangeCapital={manage.onChangeCapital}
              busyAction={manage.busyAction} desk />}
      </section>
      <TerritoryActions simulationId={simulationId} record={record} manage={manage} isIndustry={isIndustry} onOpenSection={onOpenSection} />
    </div>
  );
}

export default StateTerritoryDesk;
