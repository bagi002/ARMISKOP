import {
  INFRASTRUCTURE_DECAY_RATE,
  resolveInfrastructureAttraction,
  resolveInfrastructureInvestmentCost
} from '../utils/economyEngine.js';
import { formatEur, formatInfrastructure, formatMultiplier } from '../utils/cityEconomyUi';
import { resolveAffordablePoints } from '../utils/investSliderUi';
import InvestSlider, { InvestEffect } from './invest/InvestSlider';
import { GamePanel, StatTile } from './ui';

const QUICK_POINTS = [1, 5, 10, 25, 50];

function CityInfrastructurePanel({ city, costs, fund, isBusy, onInvest }) {
  const maxPoints = costs.maxInfrastructurePointsPerAction;
  const costFactor = city.governmentCostFactors?.infrastructure ?? 1;
  const costOf = (value) => costFactor * resolveInfrastructureInvestmentCost(city.infrastructure, city.population, value);
  const affordable = resolveAffordablePoints({ max: maxPoints, budget: fund.amount, costOf });
  const targets = QUICK_POINTS.filter((points) => points < affordable).map((points) => ({ points, label: `+${points}` }));
  const decay = city.infrastructure * INFRASTRUCTURE_DECAY_RATE;

  return (
    <>
      <GamePanel className="city-panel city-infra-panel" eyebrow="Infrastruktura" title={formatInfrastructure(city.infrastructure)}>
        <div className="city-infra-stats">
          <StatTile label="Privlačnost" value={formatMultiplier(city.infrastructureAttraction)} />
          <StatTile label="Pad sljedećeg poteza" value={`-${formatInfrastructure(decay)}`} tone="red" />
          <StatTile label="Cijena jednog poena" value={formatEur(costs.infrastructurePointCost)} />
        </div>
        <details className="city-rules">
          <summary>Kako radi infrastruktura?</summary>
          <p className="ui-muted">
            Bolja infrastruktura (zajedno sa niskom nezaposlenošću) privlači više novorođenih stanovnika svijeta. Nema gornje
            granice, ali svaki sljedeći poen je skuplji, a nivo opada {INFRASTRUCTURE_DECAY_RATE * 100}% svaki potez.
          </p>
        </details>
      </GamePanel>

      <GamePanel className="city-panel city-invest-form" title="Odluke">
        <InvestSlider label="Ulaganje u infrastrukturu" unit="Poeni" stamp={city.infrastructure} max={maxPoints} fund={fund} costOf={costOf}
          jumps={targets} goal={{ label: 'Za 1 poen', points: 1 }} isBusy={isBusy} onSubmit={onInvest}
          renderEffect={(points) => {
            const next = city.infrastructure + points;
            return (
              <>
                <InvestEffect label="Infrastruktura" before={formatInfrastructure(city.infrastructure)} after={formatInfrastructure(next)} />
                <InvestEffect label="Privlačnost" before={formatMultiplier(city.infrastructureAttraction)} after={formatMultiplier(resolveInfrastructureAttraction(next))} />
                <InvestEffect label="Pad / potez" before={`−${formatInfrastructure(decay)}`} after={`−${formatInfrastructure(next * INFRASTRUCTURE_DECAY_RATE)}`} />
              </>
            );
          }} />
      </GamePanel>
    </>
  );
}

export default CityInfrastructurePanel;
