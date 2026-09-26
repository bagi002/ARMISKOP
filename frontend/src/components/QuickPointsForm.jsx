import { useState } from 'react';
import { formatEur } from '../utils/cityEconomyUi';

// Brzi izbor poena + rucni unos sa cenom; placa drzava sa budzetom `budget`.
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
  const [points, setPoints] = useState(String(defaultPoints ?? quickPoints[0]));
  const parsedPoints = Number(points);
  const isValid = Number.isInteger(parsedPoints) && parsedPoints >= 1 && parsedPoints <= max;
  const cost = isValid ? costOf(parsedPoints) : 0;
  const canAfford = isValid && cost <= budget;

  return (
    <form
      className={`quick-points-form ${compact ? 'compact' : ''}`}
      onSubmit={(event) => {
        event.preventDefault();
        if (canAfford) onSubmit(parsedPoints, cost);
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
      </div>
      <div className="city-action-form">
        <label>
          {label}
          <input type="number" min="1" max={max} step="1" value={points} onChange={(event) => setPoints(event.target.value)} />
        </label>
        <span className={`city-action-cost ${canAfford ? '' : 'negative'}`}>
          {isValid ? `${formatEur(cost)}${canAfford ? '' : ' - nedovoljno budzeta'}` : `Ceo broj od 1 do ${max}`}
        </span>
        <button type="submit" className="button primary" disabled={!canAfford || isBusy}>
          {isBusy ? busyLabel : submitLabel}
        </button>
      </div>
    </form>
  );
}

export default QuickPointsForm;
