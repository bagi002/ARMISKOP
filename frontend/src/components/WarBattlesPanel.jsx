import BattleCard from './BattleCard';
import { EmptyState } from './ui';

function WarBattlesPanel({ battles, simulationId, warId, emptyTitle, emptyHint }) {
  if (battles.length === 0) {
    return <EmptyState title={emptyTitle} message={emptyHint} />;
  }

  return (
    <div className="battles-list">
      {battles.map((battle) => (
        <BattleCard key={battle.id} battle={battle} simulationId={simulationId} warId={warId} />
      ))}
    </div>
  );
}

export default WarBattlesPanel;
