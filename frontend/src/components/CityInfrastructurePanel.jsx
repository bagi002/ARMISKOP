import { useState } from 'react';
import {
  INFRASTRUCTURE_DECAY_RATE,
  resolveInfrastructureAttraction,
  resolveInfrastructureInvestmentCost
} from '../utils/economyEngine.js';
import { formatEur, formatInfrastructure, formatMultiplier } from '../utils/cityEconomyUi';
import { shortageText } from '../utils/stateBudgetSpendUi';
import { GameButton, GamePanel, StatTile } from './ui';


const QUICK_POINTS = [1, 5, 10, 25, 50];

function CityInfrastructurePanel({ city, costs, stateBudget, isBusy, onInvest }) {
  const [points, setPoints] = useState('5');
  const maxPoints = costs.maxInfrastructurePointsPerAction;
  const parsedPoints = Number(points);
  const isValid = Number.isInteger(parsedPoints) && parsedPoints >= 1 && parsedPoints <= maxPoints;
  const costFactor = city.governmentCostFactors?.infrastructure ?? 1;
  const costOf = (value) => costFactor * resolveInfrastructureInvestmentCost(city.infrastructure, city.population, value);
  const cost = isValid ? costOf(parsedPoints) : 0;
  const canAfford = cost <= stateBudget;
  const nextLevel = city.infrastructure + (isValid ? parsedPoints : 0);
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

      <GamePanel as="form" className="city-panel city-invest-form" title="Odluke" aria-label="Ulaganje u infrastrukturu" onSubmit={(event) => {
        event.preventDefault();
        if (isValid && canAfford) onInvest(parsedPoints, cost);
      }}>
        <div className="city-quick-points" role="group" aria-label="Brzi izbor poena">
          {QUICK_POINTS.map((value) => (
            <button
              key={value}
              type="button"
              className={`city-quick-point ${parsedPoints === value ? 'active' : ''} ${costOf(value) > stateBudget ? 'unaffordable' : ''}`}
              onClick={() => setPoints(String(value))}
            >
              <strong>+{value}</strong>
              <span>{formatEur(costOf(value))}</span>
            </button>
          ))}
        </div>
        <div className="city-infra-submit">
          <label className="city-infra-points">
            <span>Poeni</span>
            <input type="number" min="1" max={maxPoints} step="1" value={points} onChange={(event) => setPoints(event.target.value)} />
          </label>
          <div className="city-infra-preview">
            {isValid ? (
              <>
                <span>
                  {formatInfrastructure(city.infrastructure)} → <strong>{formatInfrastructure(nextLevel)}</strong>
                  <span className="ui-muted"> · privlačnost {formatMultiplier(resolveInfrastructureAttraction(nextLevel))}</span>
                </span>
                <span className={`city-action-cost ${canAfford ? '' : 'negative'}`}>
                  {formatEur(cost)}{canAfford ? '' : ` - ${shortageText('infrastructure').toLowerCase()}`}
                </span>
              </>
            ) : (
              <span className="city-action-cost negative">Unesi cio broj od 1 do {maxPoints}</span>
            )}
          </div>
          <GameButton variant="primary" type="submit" disabled={!isValid || !canAfford || isBusy}>
            {isBusy ? 'Ulaganje...' : 'Uloži'}
          </GameButton>
        </div>
      </GamePanel>
    </>
  );
}

export default CityInfrastructurePanel;
