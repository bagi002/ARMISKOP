import { resolveInfrastructureInvestmentCost } from '../../utils/economyEngine.js';
import { factoryInvestmentCost } from '../../utils/stateSectionDetailsUi';
import { resolveSpendBudget } from '../../utils/stateBudgetSpendUi';
import { formatEur, formatXp } from '../../utils/cityEconomyUi';
import QuickPointsForm from '../QuickPointsForm';
import { EmptyState, GamePanel } from '../ui';

// Jedan isti obracun za igracke sekcije i GM Upravljanje.
function StateDevelopmentActions({ kind, state, cities = [], factories = [], limits, busyAction, onInvestFactories, onInvestInfrastructure }) {
  const industry = kind === 'factory';
  const count = industry ? factories.length : cities.length;
  const budget = resolveSpendBudget(state.budgetPots, kind, state.budget);
  const costOf = industry ? (points) => factoryInvestmentCost(state, factories, points)
    : (points) => (state.governmentCostFactors?.infrastructure ?? 1) * cities.reduce(
      (sum, city) => sum + resolveInfrastructureInvestmentCost(city.infrastructure, city.population, points)
        * (city.governmentCostFactors?.infrastructure ?? 1) * (city.constructionCostFactor ?? 1), 0
    );
  return (
    <GamePanel chamfered={false} eyebrow="Odluke" title={industry ? 'Ulaganje u sve fabrike' : 'Infrastruktura svih gradova'}>
      {count ? <>
        <p className="ui-muted">Svaki od {count} {industry ? 'pogona dobija isti broj XP poena' : 'gradova dobija isti broj poena infrastrukture'}.
          {' '}Cijena uključuje popuste vlade{industry ? ' i inženjera razvoja' : ''}.
          {industry ? ` Gubitak po potezu: ${formatXp(state.factoryXpDecay)}.` : ''}</p>
        <p>{budget.label}: <strong>{formatEur(budget.amount)}</strong></p>
        <QuickPointsForm quickPoints={industry ? [10, 50, 100, 500] : [1, 5, 10, 25]} defaultPoints={industry ? 50 : 5}
          max={industry ? limits.maxFactoryXpPerAction : limits.maxInfrastructurePointsPerAction}
          budget={budget.amount} costOf={costOf} label={industry ? 'XP po fabrici' : 'Poeni po gradu'}
          submitLabel={industry ? 'Uloži u sve fabrike' : 'Uloži u sve gradove'} isBusy={Boolean(busyAction)}
          onSubmit={industry ? onInvestFactories : onInvestInfrastructure} />
      </> : <EmptyState title={industry ? 'Nema fabrika' : 'Nema gradova'}
        message={industry ? 'Fabrike se grade na stranici grada.' : 'Osnuj grad da bi ulagao u infrastrukturu.'} />}
    </GamePanel>
  );
}

export default StateDevelopmentActions;
