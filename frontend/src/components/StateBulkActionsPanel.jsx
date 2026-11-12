import { resolveFactoryInvestmentCost, resolveInfrastructureInvestmentCost } from '../utils/economyEngine.js';
import { formatEur, formatXp } from '../utils/cityEconomyUi';
import { resolveSpendBudget } from '../utils/stateBudgetSpendUi';
import QuickPointsForm from './QuickPointsForm';

// Grupne akcije nad svim gradovima i fabrikama drzave; placa se iz budzeta Infrastruktura odnosno Industrija.
function StateBulkActionsPanel({ state, cities, factories, limits, busyAction, onInvestInfrastructure, onInvestFactories }) {
  const factoryCount = factories.length;
  const costFactors = state.governmentCostFactors ?? { factoryXp: 1, infrastructure: 1 };
  const infrastructureCostOf = (points) => costFactors.infrastructure * cities.reduce(
    (sum, city) => sum + resolveInfrastructureInvestmentCost(city.infrastructure, city.population, points),
    0
  );
  const factoriesCostOf = (points) => costFactors.factoryXp * factories.reduce(
    (sum, factory) => sum + resolveFactoryInvestmentCost(points, factory.engineerEffects?.development ?? 0),
    0
  );
  const discountedCount = factories.filter((factory) => (factory.engineerEffects?.development ?? 0) > 0).length;
  const infrastructureBudget = resolveSpendBudget(state.budgetPots, 'infrastructure', state.budget);
  const industryBudget = resolveSpendBudget(state.budgetPots, 'factory', state.budget);

  return (
    <div className="state-bulk-grid">
      <section className="panel-card economy-card state-bulk-action">
        <h3>Infrastruktura svih gradova</h3>
        <p className="muted-text">
          Svaki od {cities.length} gradova dobija isti broj poena; cena zavisi od velicine i nivoa grada.
        </p>
        <p className="state-bulk-budget">{infrastructureBudget.label}: <strong>{formatEur(infrastructureBudget.amount)}</strong></p>
        <QuickPointsForm
          quickPoints={[1, 5, 10, 25]}
          defaultPoints={5}
          max={limits.maxInfrastructurePointsPerAction}
          budget={infrastructureBudget.amount}
          costOf={infrastructureCostOf}
          label="Poeni po gradu"
          submitLabel="Ulozi u sve gradove"
          isBusy={busyAction === 'bulk-infrastructure'}
          onSubmit={onInvestInfrastructure}
        />
      </section>
      <section className="panel-card economy-card state-bulk-action">
        <h3>XP svih fabrika</h3>
        {factoryCount > 0 ? (
          <>
            <p className="muted-text">
              Svaka od {factoryCount} fabrika dobija isti broj XP poena ({formatEur(resolveFactoryInvestmentCost(1))} po poenu
              {discountedCount > 0 ? `, jeftinije u ${discountedCount} fabrika sa inzenjerima razvoja` : ''}).
              Fabrike drzave zajedno gube {formatXp(state.factoryXpDecay)} po potezu.
            </p>
            <p className="state-bulk-budget">{industryBudget.label}: <strong>{formatEur(industryBudget.amount)}</strong></p>
            <QuickPointsForm
              quickPoints={[10, 50, 100, 500]}
              defaultPoints={50}
              max={limits.maxFactoryXpPerAction}
              budget={industryBudget.amount}
              costOf={factoriesCostOf}
              label="XP po fabrici"
              submitLabel="Ulozi u sve fabrike"
              isBusy={busyAction === 'bulk-factories'}
              onSubmit={onInvestFactories}
            />
          </>
        ) : (
          <p className="city-empty-note muted-text">Drzava jos nema fabrika. Fabrike se grade na stranici grada.</p>
        )}
      </section>
    </div>
  );
}

export default StateBulkActionsPanel;
