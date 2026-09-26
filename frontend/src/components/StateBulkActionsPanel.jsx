import { resolveFactoryInvestmentCost, resolveInfrastructureInvestmentCost } from '../utils/economyEngine.js';
import { formatEur, formatXp } from '../utils/cityEconomyUi';
import QuickPointsForm from './QuickPointsForm';

// Grupne akcije nad svim gradovima i fabrikama drzave; placa drzava jednim umanjenjem budzeta.
function StateBulkActionsPanel({ state, cities, factoryCount, limits, busyAction, onInvestInfrastructure, onInvestFactories }) {
  const infrastructureCostOf = (points) => cities.reduce(
    (sum, city) => sum + resolveInfrastructureInvestmentCost(city.infrastructure, city.population, points),
    0
  );
  const factoriesCostOf = (points) => resolveFactoryInvestmentCost(points) * factoryCount;

  return (
    <div className="state-bulk-grid">
      <section className="panel-card economy-card state-bulk-action">
        <h3>Infrastruktura svih gradova</h3>
        <p className="muted-text">
          Svaki od {cities.length} gradova dobija isti broj poena; cena zavisi od velicine i nivoa grada.
        </p>
        <QuickPointsForm
          quickPoints={[1, 5, 10, 25]}
          defaultPoints={5}
          max={limits.maxInfrastructurePointsPerAction}
          budget={state.budget}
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
              Svaka od {factoryCount} fabrika dobija isti broj XP poena ({formatEur(resolveFactoryInvestmentCost(1))} po poenu).
              Fabrike drzave zajedno gube {formatXp(state.factoryXpDecay)} po potezu.
            </p>
            <QuickPointsForm
              quickPoints={[10, 50, 100, 500]}
              defaultPoints={50}
              max={limits.maxFactoryXpPerAction}
              budget={state.budget}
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
