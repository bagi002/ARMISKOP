import BattleCard from './BattleCard';

function WarBattlesPanel({ battles, simulationId, warId, emptyTitle, emptyHint }) {
  if (battles.length === 0) {
    return (
      <div className="wars-empty-state">
        <strong>{emptyTitle}</strong>
        <span>{emptyHint}</span>
      </div>
    );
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
