import {
  INFRASTRUCTURE_DECAY_RATE,
  resolveInfrastructureAttraction,
  resolveInfrastructureInvestmentCost
} from '../utils/economyEngine.js';
import { formatEur, formatInfrastructure, formatMultiplier } from '../utils/cityEconomyUi';
import { resolveAffordablePoints } from '../utils/investSliderUi';
import InvestSlider, { InvestEffect } from './invest/InvestSlider';
import { GamePanel } from './ui';

const QUICK_POINTS = [1, 5, 10, 25, 50];

function CityInfrastructurePanel({ city, costs, fund, isBusy, onInvest, outcomeOnly = false }) {
  const maxPoints = costs.maxInfrastructurePointsPerAction;
  const costFactor = (city.governmentCostFactors?.infrastructure ?? 1) * (city.constructionCostFactor ?? 1);
  const costOf = (value) => costFactor * resolveInfrastructureInvestmentCost(city.infrastructure, city.population, value);
  const affordable = resolveAffordablePoints({ max: maxPoints, budget: fund.amount, costOf });
  const targets = QUICK_POINTS.filter((points) => points < affordable).map((points) => ({ points, label: `+${points}` }));
  // Urbanistički zavod usporava pad (REQ-SW-1721).
  const decayRate = INFRASTRUCTURE_DECAY_RATE * (city.infrastructureDecayFactor ?? 1);
  const decay = city.infrastructure * decayRate;

  return (
    <>
      <GamePanel className="city-panel city-infra-panel" title={`Infrastruktura · nivo ${formatInfrastructure(city.infrastructure)}`}>
        <dl className="ks-city-rows">
          <div><dt>Pad sljedećeg poteza</dt><dd className="negative">−{formatInfrastructure(decay)}</dd></div>
          <div><dt>Cijena jednog poena</dt><dd>{formatEur(costs.infrastructurePointCost)}</dd></div>
        </dl>
      </GamePanel>

      <GamePanel className="city-panel city-invest-form" title="Odluke">
        <InvestSlider label="Ulaganje u infrastrukturu" unit="Poeni" stamp={city.infrastructure} max={maxPoints} fund={fund} costOf={costOf}
          jumps={targets} goal={{ label: 'Za 1 poen', points: 1 }} isBusy={isBusy} onSubmit={onInvest}
          outcomeTitle={outcomeOnly ? 'Poslije ulaganja' : null}
          renderEffect={(points) => {
            const next = city.infrastructure + points;
            return (
              <>
                <InvestEffect onlyAfter={outcomeOnly} label="Infrastruktura" before={formatInfrastructure(city.infrastructure)} after={formatInfrastructure(next)} />
                <InvestEffect onlyAfter={outcomeOnly} label="Privlačnost" before={formatMultiplier(city.infrastructureAttraction)} after={formatMultiplier(resolveInfrastructureAttraction(next))} />
                <InvestEffect onlyAfter={outcomeOnly} label="Pad / potez" before={`−${formatInfrastructure(decay)}`} after={`−${formatInfrastructure(next * decayRate)}`} />
              </>
            );
          }} />
        <details className="city-rules">
          <summary>Kako radi infrastruktura?</summary>
          <p className="ui-muted">
            Bolja infrastruktura (zajedno sa niskom nezaposlenošću) privlači više novorođenih stanovnika svijeta. Nema gornje
            granice, ali svaki sljedeći poen je skuplji, a nivo opada {formatInfrastructure(decayRate * 100)}% svaki potez.
          </p>
        </details>
      </GamePanel>
    </>
  );
}

export default CityInfrastructurePanel;
