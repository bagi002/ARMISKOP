import { useState } from 'react';
import { formatEur } from '../utils/cityEconomyUi';
import { GameButton } from './ui';

function resolveMaxAffordable(max, budget, costOf) {
  const policyMax = Math.max(1, Number(max) || 1);
  const unitCost = Number(costOf(1)) || 0;
  if (unitCost <= 0) return policyMax;
  return Math.max(0, Math.min(policyMax, Math.floor(Number(budget) / unitCost)));
}

// Brzi izbor poena + rucni unos; "Sve" troši cijeli dostupni budzet do policy max-a.
function QuickPointsForm({
  quickPoints,
  defaultPoints,
  max,
  budget,
  costOf,
  label = 'Poeni',
  submitLabel,
  busyLabel = 'Ulaganje...',
  isBusy = false,
  compact = false,
  onSubmit
}) {
  const maxAffordable = resolveMaxAffordable(max, budget, costOf);
  const [points, setPoints] = useState(String(defaultPoints ?? quickPoints[0]));
  const parsedPoints = Number(points);
  const effectiveMax = Math.max(1, Math.min(Number(max) || 1, Math.max(maxAffordable, 1)));
  const isValid = Number.isInteger(parsedPoints) && parsedPoints >= 1 && parsedPoints <= Number(max);
  const cost = isValid ? costOf(parsedPoints) : 0;
  const canAfford = isValid && cost <= budget;

  return (
    <form
      className={`quick-points-form ${compact ? 'compact' : ''}`}
      onSubmit={(event) => {
        event.preventDefault();
        if (canAfford && !isBusy) onSubmit(parsedPoints, cost);
      }}
    >
      <div className="city-quick-points" role="group" aria-label="Brzi izbor poena">
        {quickPoints.map((value) => (
          <button
            key={value}
            type="button"
            className={`city-quick-point ${parsedPoints === value ? 'active' : ''} ${costOf(value) > budget ? 'unaffordable' : ''}`}
            onClick={() => setPoints(String(value))}
          >
            <strong>+{value}</strong>
            {compact ? null : <span>{formatEur(costOf(value))}</span>}
          </button>
        ))}
        {maxAffordable >= 1 ? (
          <button
            type="button"
            className={`city-quick-point ${parsedPoints === maxAffordable ? 'active' : ''}`}
            onClick={() => setPoints(String(maxAffordable))}
            title={`Ulozi sav dostupni budzet (do ${maxAffordable} poena)`}
          >
            <strong>Sve</strong>
            {compact ? null : <span>{formatEur(costOf(maxAffordable))}</span>}
          </button>
        ) : null}
      </div>
      <div className="city-action-form">
        <label>
          {label}
          <input type="number" min="1" max={effectiveMax} step="1" value={points} onChange={(event) => setPoints(event.target.value)} />
        </label>
        <span className={`city-action-cost ${canAfford ? '' : 'negative'}`}>
          {isValid ? `${formatEur(cost)}${canAfford ? '' : ' - nedovoljno budzeta'}` : `Ceo broj od 1 do ${max}`}
        </span>
        <GameButton variant="primary" type="submit" disabled={!canAfford || isBusy}>
          {isBusy ? busyLabel : submitLabel}
        </GameButton>
      </div>
    </form>
  );
}

export default QuickPointsForm;
