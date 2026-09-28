import { useState } from 'react';
import { resolveFactoryInvestmentCost } from '../utils/economyEngine.js';
import { formatEur, formatPercent, formatPopulation, formatXp } from '../utils/cityEconomyUi';
import { resolveFactoryStatus } from '../utils/cityFactoryPanelUi';
import FactoryNameEditor from './FactoryNameEditor';
import FactoryXpMeter from './FactoryXpMeter';
import QuickPointsForm from './QuickPointsForm';

const QUICK_XP = [10, 50, 100, 500];

function CityFactoryRow({ factory, otherNames, costs, stateBudget, busyAction, onInvest, onRename }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const status = resolveFactoryStatus(factory);
  const isInvesting = busyAction === `invest-${factory.id}`;
  const canReachNext = factory.nextLevelCost <= stateBudget;
  const workersPercent = factory.staffingPercent ?? 0;

  return (
    <li className={`city-factory-row ${status.tone}`}>
      <div className="city-factory-row-main">
        <div className="city-factory-cell name">
          <FactoryNameEditor
            key={factory.name}
            name={factory.name}
            otherNames={otherNames}
            isBusy={busyAction === `rename-factory-${factory.id}`}
            onRename={(name) => onRename(factory.id, name)}
          />
          {status.tone !== 'good' ? <small className={`city-factory-flag ${status.tone}`}>{status.label}</small> : null}
        </div>

        <div className="city-factory-cell level" data-label="Nivo">
          <FactoryXpMeter factory={factory} compact />
        </div>

        <div className="city-factory-cell workers" data-label="Radnici">
          <span>
            {formatPopulation(factory.workers)} <span className="muted-text">/ {formatPopulation(factory.capacity)}</span>
          </span>
          <div className="city-meter workers"><span style={{ width: `${workersPercent}%` }} /></div>
        </div>

        <div className="city-factory-cell profit" data-label="Profit / potez">
          <strong className="positive">{formatEur(factory.profit)}</strong>
          {workersPercent < 100 ? <small className="muted-text">{formatPercent(workersPercent, 0)} planiranog</small> : null}
        </div>

        <div className="city-factory-cell actions">
          <button
            type="button"
            className="button primary city-factory-level-up"
            disabled={!canReachNext || isInvesting}
            title={canReachNext
              ? `${formatXp(factory.xpToNextLevel)} · +${formatPopulation(factory.nextLevelCapacityGain)} radnih mesta`
              : 'Nedovoljno budzeta drzave'}
            onClick={() => onInvest(factory.id, factory.xpToNextLevel, factory.nextLevelCost)}
          >
            {isInvesting ? 'Ulaganje...' : `Nivo ${factory.level + 1} · ${formatEur(factory.nextLevelCost)}`}
          </button>
          <button
            type="button"
            className="city-factory-icon-button"
            aria-expanded={isExpanded}
            title={isExpanded ? 'Sakrij detalje' : 'Detalji i proizvoljno ulaganje'}
            onClick={() => setIsExpanded((current) => !current)}
          >
            {isExpanded ? '▴' : '▾'}
          </button>
        </div>
      </div>

      {isExpanded ? (
        <div className="city-factory-row-extra">
          <dl className="city-factory-details">
            <div><dt>Gubitak XP / potez</dt><dd className={factory.dropsNextTurn ? 'negative' : ''}>-{formatXp(factory.xpDecay)}</dd></div>
            <div><dt>Do sledeceg nivoa</dt><dd>{formatXp(factory.xpToNextLevel)}</dd></div>
            <div><dt>Sledeci nivo donosi</dt><dd>+{formatPopulation(factory.nextLevelCapacityGain)} radnih mesta</dd></div>
            <div><dt>Planirani profit</dt><dd>{formatEur(factory.plannedProfit)}</dd></div>
          </dl>
          <QuickPointsForm
            compact
            quickPoints={QUICK_XP}
            max={costs.maxFactoryXpPerAction}
            budget={stateBudget}
            costOf={resolveFactoryInvestmentCost}
            label="XP poeni"
            submitLabel="Ulozi"
            isBusy={isInvesting}
            onSubmit={(points, cost) => onInvest(factory.id, points, cost)}
          />
        </div>
      ) : null}
    </li>
  );
}

export default CityFactoryRow;
