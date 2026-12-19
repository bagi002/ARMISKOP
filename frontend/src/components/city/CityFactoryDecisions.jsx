import { resolveFactoryInvestmentCost } from '../../utils/economyEngine.js';
import { formatEur, formatPopulation, formatXp } from '../../utils/cityEconomyUi';
import { shortageText } from '../../utils/stateBudgetSpendUi';
import QuickPointsForm from '../QuickPointsForm';
import { GameButton, GamePanel } from '../ui';

const QUICK_XP = [10, 50, 100, 500];

// Panel "Odluke" fabrike: podizanje nivoa i proizvoljno ulaganje, svaka akcija sa cijenom (REQ-SW-635).
function CityFactoryDecisions({ factory, costs, stateBudget, isInvesting, onInvest }) {
  const canReachNext = factory.nextLevelCost <= stateBudget;
  const discount = factory.engineerEffects?.development ?? 0;
  return (
    <GamePanel title="Odluke" chamfered={false} className="asset-decisions">
      <div className="asset-decision">
        <GameButton variant="primary" disabled={!canReachNext || isInvesting} title={canReachNext ? '' : shortageText('factory')} onClick={() => onInvest(factory.id, factory.xpToNextLevel, factory.nextLevelCost)}
        >
          {isInvesting ? 'Ulaganje...' : `Podigni na nivo ${factory.level + 1} · ${formatEur(factory.nextLevelCost)}`}
        </GameButton>
        <small className="ui-muted">
          +{formatPopulation(factory.nextLevelCapacityGain)} radnih mjesta · još {formatXp(factory.xpToNextLevel)}
        </small>
      </div>
      <section className="asset-detail-section">
        <h4>Proizvoljno ulaganje</h4>
        <QuickPointsForm
          quickPoints={QUICK_XP}
          max={costs.maxFactoryXpPerAction}
          budget={stateBudget}
          costOf={(points) => resolveFactoryInvestmentCost(points, discount) * (factory.governmentXpCostFactor ?? 1)}
          label="XP poeni"
          submitLabel="Ulozi"
          isBusy={isInvesting}
          onSubmit={(points, cost) => onInvest(factory.id, points, cost)}
        />
      </section>
    </GamePanel>
  );
}

export default CityFactoryDecisions;
