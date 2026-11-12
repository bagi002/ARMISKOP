import { useState } from 'react';
import {
  INFRASTRUCTURE_DECAY_RATE,
  resolveInfrastructureAttraction,
  resolveInfrastructureInvestmentCost
} from '../utils/economyEngine.js';
import { formatEur, formatInfrastructure, formatMultiplier } from '../utils/cityEconomyUi';
import { shortageText } from '../utils/stateBudgetSpendUi';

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
    <section className="panel-card economy-card city-panel city-infra-panel">
      <div className="city-panel-heading">
        <h2>Infrastruktura</h2>
        <span className="city-level-value">{formatInfrastructure(city.infrastructure)}</span>
      </div>

      <dl className="city-infra-stats">
        <div><dt>Privlacnost</dt><dd>{formatMultiplier(city.infrastructureAttraction)}</dd></div>
        <div><dt>Pad sledeceg poteza</dt><dd className="negative">-{formatInfrastructure(decay)}</dd></div>
        <div><dt>Cena jednog poena</dt><dd>{formatEur(costs.infrastructurePointCost)}</dd></div>
      </dl>

      <form
        className="city-invest-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (isValid && canAfford) onInvest(parsedPoints, cost);
        }}
      >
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
                  <span className="muted-text"> · privlacnost {formatMultiplier(resolveInfrastructureAttraction(nextLevel))}</span>
                </span>
                <span className={`city-action-cost ${canAfford ? '' : 'negative'}`}>
                  {formatEur(cost)}{canAfford ? '' : ` - ${shortageText('infrastructure').toLowerCase()}`}
                </span>
              </>
            ) : (
              <span className="city-action-cost negative">Unesi ceo broj od 1 do {maxPoints}</span>
            )}
          </div>
          <button type="submit" className="button primary" disabled={!isValid || !canAfford || isBusy}>
            {isBusy ? 'Ulaganje...' : 'Ulozi'}
          </button>
        </div>
      </form>

      <details className="city-rules">
        <summary>Kako radi infrastruktura?</summary>
        <p className="muted-text">
          Bolja infrastruktura (zajedno sa niskom nezaposlenoscu) privlaci vise novorodjenih stanovnika sveta. Nema gornje
          granice, ali svaki sledeci poen je skuplji, a nivo opada {INFRASTRUCTURE_DECAY_RATE * 100}% svaki potez.
        </p>
      </details>
    </section>
  );
}

export default CityInfrastructurePanel;
