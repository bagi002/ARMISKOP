import { useState } from 'react';
import {
  INFRASTRUCTURE_DECAY_RATE,
  resolveInfrastructureAttraction,
  resolveInfrastructureInvestmentCost
} from '../utils/economyEngine.js';
import { formatEur, formatInfrastructure, formatMultiplier } from '../utils/cityEconomyUi';

const QUICK_POINTS = [1, 5, 10, 25, 50];

function CityInfrastructurePanel({ city, costs, stateBudget, isBusy, onInvest }) {
  const [points, setPoints] = useState('5');
  const maxPoints = costs.maxInfrastructurePointsPerAction;
  const parsedPoints = Number(points);
  const isValid = Number.isInteger(parsedPoints) && parsedPoints >= 1 && parsedPoints <= maxPoints;
  const costOf = (value) => resolveInfrastructureInvestmentCost(city.infrastructure, city.population, value);
  const cost = isValid ? costOf(parsedPoints) : 0;
  const canAfford = cost <= stateBudget;
  const nextLevel = city.infrastructure + (isValid ? parsedPoints : 0);
  const decay = city.infrastructure * INFRASTRUCTURE_DECAY_RATE;

  return (
    <section className="panel-card economy-card city-panel">
      <div className="city-panel-heading">
        <h2>Infrastruktura</h2>
        <span className="city-level-value">{formatInfrastructure(city.infrastructure)}</span>
      </div>
      <p className="muted-text">
        Bolja infrastruktura (zajedno sa niskom nezaposlenoscu) privlaci vise novorodjenih stanovnika sveta. Nema gornje granice, ali svaki sledeci poen
        je skuplji, a nivo opada {INFRASTRUCTURE_DECAY_RATE * 100}% svaki potez (sledeci potez oko
        -{formatInfrastructure(decay)}). Jedan poen sada kosta {formatEur(costs.infrastructurePointCost)}.
      </p>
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
        <div className="city-action-form">
          <label>
            Poeni
            <input type="number" min="1" max={maxPoints} step="1" value={points} onChange={(event) => setPoints(event.target.value)} />
          </label>
          <div className="city-invest-preview">
            {isValid ? (
              <>
                <span>
                  Novi nivo <strong>{formatInfrastructure(nextLevel)}</strong> · privlacnost{' '}
                  {formatMultiplier(resolveInfrastructureAttraction(nextLevel))}
                </span>
                <span className={`city-action-cost ${canAfford ? '' : 'negative'}`}>
                  Cena {formatEur(cost)}{canAfford ? '' : ' - nedovoljno budzeta'}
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
    </section>
  );
}

export default CityInfrastructurePanel;
