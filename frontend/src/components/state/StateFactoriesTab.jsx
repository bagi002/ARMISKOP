import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatPopulation, formatEur } from '../../utils/cityEconomyUi';
import SimulationFactoriesTable from '../SimulationFactoriesTable';
import { GamePanel, StatTile } from '../ui';
import StateDevelopmentActions from './StateDevelopmentActions';

function StateFactoriesTab({ simulationId, record, manage }) {
  const { state, factories } = record;
  const { ownsState } = useMultiplayer();
  const canInvest = ownsState(state.id) && (state.canManage || state.canInvestMembers);
  const sum = (key) => factories.reduce((total, factory) => total + Number(factory[key] ?? 0), 0);
  const declining = factories.filter((factory) => factory.dropsNextTurn).length;
  return (
    <div className="sc-stack">
      <div className="state-section-metrics">
        <StatTile label="Fabrike" value={factories.length} hint={`Ukupno nivoa: ${sum('level')}`} />
        <StatTile label="Radnici" value={formatPopulation(sum('workers'))} />
        <StatTile label="Prihod / potez" value={formatEur(sum('profit'))} />
        <StatTile label="Pada nivo" value={declining} tone={declining ? 'red' : 'green'} />
      </div>
      {canInvest ? <StateDevelopmentActions kind="factory" {...record} {...manage} /> : null}
      <GamePanel chamfered={false} eyebrow="Izvještaj" title="Fabrike države">
        <SimulationFactoriesTable simulationId={simulationId} factories={factories} showState={state.isConfederation}
          emptyText="Država još nema fabrika." />
      </GamePanel>
    </div>
  );
}

export default StateFactoriesTab;
