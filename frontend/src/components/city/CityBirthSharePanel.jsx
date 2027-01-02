import { useState } from 'react';
import { resolveBirthShareDelta, resolveBirthShareInvestmentCost } from '../../utils/economyEngine.js';
import { formatEur, formatPercent } from '../../utils/cityEconomyUi';
import { nationalityColor } from '../../utils/nationalityUi';
import { shortageText } from '../../utils/stateBudgetSpendUi';
import { GameButton, GamePanel } from '../ui';
import CityBirthShareBar from './CityBirthShareBar';

const QUICK_POINTS = [1, 5, 10, 25, 100];

// Udio rodjenih i ulaganje u titularnu naciju platioca (REQ-SW-642): kasa infrastrukture.
function CityBirthSharePanel({ city, scheme, payer, budget, isBusy, onInvest }) {
  const [points, setPoints] = useState('5');
  if (!scheme) return null;
  const investor = payer === 'confederation' ? scheme.investors.confederation : scheme.investors.state;
  const parsed = Number(points);
  const isValid = Number.isInteger(parsed) && parsed >= 1 && parsed <= scheme.maxPointsPerAction;
  const isFull = investor ? investor.percent >= 99.9999 : true;
  const factor = city.governmentCostFactors?.infrastructure ?? 1;
  const costOf = (value) => factor * resolveBirthShareInvestmentCost(investor?.percent ?? 0, city.population, value);
  const cost = investor && isValid ? costOf(parsed) : 0;
  const canAfford = cost <= budget;
  const after = investor && isValid ? investor.percent + resolveBirthShareDelta(investor.percent, parsed) : null;

  return (
    <>
      <GamePanel className="city-panel birth-share-panel" eyebrow="Novorođeni po nacionalnosti" title="Udio rođenih">
        <CityBirthShareBar entries={scheme.entries} />
      </GamePanel>

      {investor ? (
        <GamePanel as="form" className="city-panel city-invest-form" title={`Povećaj udio: ${investor.name}`} aria-label="Ulaganje u udio rođenih"
          onSubmit={(event) => {
            event.preventDefault();
            if (isValid && canAfford && !isFull) onInvest(parsed, cost);
          }}>
          {isFull ? <p className="ui-muted">Udio ove nacionalnosti u rođenima je već 100%.</p> : (
            <>
              <div className="city-quick-points" role="group" aria-label="Brzi izbor procentnih poena">
                {QUICK_POINTS.map((value) => (
                  <button key={value} type="button" onClick={() => setPoints(String(value))}
                    className={`city-quick-point ${parsed === value ? 'active' : ''} ${costOf(value) > budget ? 'unaffordable' : ''}`}>
                    <strong>+{value}</strong>
                    <span>{formatEur(costOf(value))}</span>
                  </button>
                ))}
              </div>
              <div className="city-infra-submit">
                <label className="city-infra-points">
                  <span>Procentnih poena</span>
                  <input type="number" min="1" max={scheme.maxPointsPerAction} step="1" value={points} onChange={(event) => setPoints(event.target.value)} />
                </label>
                <div className="city-infra-preview">
                  {after === null ? <span className="city-action-cost negative">Unesi cijeli broj od 1 do {scheme.maxPointsPerAction}</span> : (
                    <>
                      <span>{formatPercent(investor.percent)} → <strong>{formatPercent(after)}</strong></span>
                      <span className={`city-action-cost ${canAfford ? '' : 'negative'}`}>
                        {formatEur(cost)}{canAfford ? ' iz kase infrastrukture' : ` - ${shortageText('infrastructure').toLowerCase()}`}
                      </span>
                    </>
                  )}
                </div>
                <GameButton variant="primary" type="submit" disabled={!isValid || !canAfford || isBusy}>
                  {isBusy ? 'Ulaganje...' : 'Uloži'}
                </GameButton>
              </div>
            </>
          )}
        </GamePanel>
      ) : null}

      <div className="city-panel">
        <ul className="nationality-list birth-share-list">
          {scheme.entries.map((entry, index) => (
            <li key={entry.nationalityId}>
              <svg className="birth-share-swatch" viewBox="0 0 10 10" aria-hidden="true">
                <rect width="10" height="10" fill={nationalityColor(entry, index)} />
              </svg>
              <span className="nationality-name">{entry.name}</span>
              <strong className="nationality-percent">{formatPercent(entry.percent)}</strong>
            </li>
          ))}
        </ul>
        <p className="ui-muted">Novi stanovnici se dijele po ovoj shemi. Ona je odvojena od sastava ljudi koji već žive u gradu i ne mijenja se osvajanjem.</p>
      </div>
    </>
  );
}

export default CityBirthSharePanel;
