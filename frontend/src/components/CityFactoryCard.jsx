import { resolveFactoryInvestmentCost } from '../utils/economyEngine.js';
import { formatEur, formatPopulation, formatXp, resolveFactoryTone } from '../utils/cityEconomyUi';
import FactoryXpMeter from './FactoryXpMeter';
import QuickPointsForm from './QuickPointsForm';

const QUICK_XP = [10, 50, 100, 500];

function CityFactoryCard({ factory, costs, stateBudget, busyAction, onInvest }) {
  const tone = resolveFactoryTone(factory);
  const isBusy = busyAction === `invest-${factory.id}`;
  const canReachNext = factory.nextLevelCost <= stateBudget;
  const workersPercent = factory.capacity > 0 ? Math.min(100, (factory.workers / factory.capacity) * 100) : 0;

  return (
    <article className={`city-factory-card ${tone}`}>
      <header>
        <h3>{factory.name}</h3>
        <span className="muted-text">-{formatXp(factory.xpDecay)} / potez</span>
      </header>
      <FactoryXpMeter factory={factory} />
      <div className="city-factory-facts">
        <div>
          <span className="muted-text">Radnici</span>
          <strong>{formatPopulation(factory.workers)} / {formatPopulation(factory.capacity)}</strong>
          <div className="city-meter workers"><span style={{ width: `${workersPercent}%` }} /></div>
        </div>
        <div>
          <span className="muted-text">Profit / potez</span>
          <strong className="positive">{formatEur(factory.profit)}</strong>
        </div>
      </div>
      {factory.dropsNextTurn ? (
        <p className="city-factory-warning">Bez ulaganja fabrika sledeceg poteza pada na nivo {factory.level - 1}.</p>
      ) : null}
      <button
        type="button"
        className="button secondary city-factory-next"
        disabled={!canReachNext || isBusy}
        title={`+${formatPopulation(factory.nextLevelCapacityGain)} radnih mesta`}
        onClick={() => onInvest(factory.id, factory.xpToNextLevel, factory.nextLevelCost)}
      >
        <span>{isBusy ? 'Ulaganje...' : `Do nivoa ${factory.level + 1}`}</span>
        <small>{formatXp(factory.xpToNextLevel)} · {formatEur(factory.nextLevelCost)}</small>
      </button>
      <details className="city-factory-more">
        <summary>Ulozi proizvoljan broj XP poena</summary>
        <QuickPointsForm
          compact
          quickPoints={QUICK_XP}
          max={costs.maxFactoryXpPerAction}
          budget={stateBudget}
          costOf={resolveFactoryInvestmentCost}
          label="XP poeni"
          submitLabel="Ulozi"
          isBusy={isBusy}
          onSubmit={(points, cost) => onInvest(factory.id, points, cost)}
        />
      </details>
    </article>
  );
}

export default CityFactoryCard;
