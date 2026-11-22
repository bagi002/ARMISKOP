import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatInfrastructure, formatPopulation } from '../../utils/cityEconomyUi';
import { StatTile } from '../ui';
import StateCitiesActions from './StateCitiesActions';
import StateCitiesDirectory from './StateCitiesDirectory';

function StateCitiesTab({ simulationId, record, manage }) {
  const { state, cities } = record;
  const { ownsState } = useMultiplayer();
  const canAct = ownsState(state.id) && (state.canManage || state.canInvestMembers);
  const infrastructure = cities.length ? cities.reduce((sum, city) => sum + Number(city.infrastructure), 0) / cities.length : null;
  return (
    <div className="sc-stack">
      <div className="state-section-metrics">
        <StatTile label="Gradovi" value={cities.length} />
        <StatTile label="Stanovnici" value={formatPopulation(state.population)} />
        <StatTile label="Prosjecna infrastruktura" value={infrastructure === null ? '—' : formatInfrastructure(infrastructure)} />
        <StatTile label="Okupirani" value={cities.filter((city) => city.isOccupied).length} tone={cities.some((city) => city.isOccupied) ? 'red' : 'neutral'} />
      </div>
      {canAct ? <StateCitiesActions simulationId={simulationId} record={record} manage={manage} /> : null}
      <StateCitiesDirectory simulationId={simulationId} cities={cities} showState={state.isConfederation}
        state={state} onChangeCapital={manage.onChangeCapital} busyAction={manage.busyAction} />
    </div>
  );
}

export default StateCitiesTab;
