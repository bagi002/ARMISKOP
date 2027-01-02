import { useId, useState } from 'react';
import { formatEur } from '../../utils/cityEconomyUi';
import { resolveAffordablePoints } from '../../utils/investSliderUi';
import { GameButton } from '../ui';

// Poruka iznad klizača: šta nedostaje za sljedeći cilj i put do prenosa u kasu.
function FundNote({ fund, goal, missing }) {
  if (!goal || missing <= 0) return null;
  return (
    <p className="ks-invest-need" role="note">
      <span>{goal.label} treba {formatEur(goal.cost)}, a nedostaje <strong>{formatEur(missing)}</strong>.</span>
      {fund.href ? <GameButton size="small" to={fund.href}>Prenesi novac u kasu</GameButton> : null}
    </p>
  );
}

function costText({ points, isValid, cost, max, fund }) {
  if (!isValid) return { text: `Upiši cio broj od 0 do ${max.toLocaleString('sr-RS')}`, isBad: true };
  const missing = cost - fund.amount;
  if (points > 0 && missing > 0) return { text: `${formatEur(cost)} · nedostaje ${formatEur(missing)}`, isBad: true };
  return { text: formatEur(cost), isBad: false };
}

// Jedan klizač za ulaganje (REQ-SW-1453): od 0 do onoga što kasa plaća, uz upis broja, oznake ciljeva i prikaz učinka.
// `fund` je kasa { label, amount, href }, `ticks` i `jumps` su ciljevi { points, label }, `goal` prvi cilj { label, points },
// a `renderEffect(points, cost)` crta učinak. Uz `outcomeTitle` (REQ-SW-1581) učinak ima naslov i prikazuje samo nove
// vrijednosti, a bez unesenih poena pokazuje ishod prvog cilja. `stamp` je stanje objekta: poslije uloženog klizač se vraća na početni cilj.
function InvestSlider({ label, unit, stamp, max: maxPoints, fund, costOf, ticks = [], jumps = [], goal = null, renderEffect, submitLabel = 'Uloži', outcomeTitle = null, isBusy, onSubmit }) {
  const inputId = useId();
  const max = Math.max(0, Number(maxPoints) || 0);
  const [draft, setDraft] = useState(null);
  const affordable = resolveAffordablePoints({ max, budget: fund.amount, costOf });
  const initial = goal && goal.points <= affordable ? goal.points : 0;
  const text = draft?.stamp === stamp ? draft.text : String(initial);
  const setPoints = (value) => setDraft({ stamp, text: String(value) });
  const points = Number(text);
  const isValid = text.trim() !== '' && Number.isInteger(points) && points >= 0 && points <= max;
  const cost = isValid ? costOf(points) : 0;
  const note = costText({ points, isValid, cost, max, fund });
  const canInvest = isValid && points > 0 && points <= affordable && !isBusy;
  const goalCost = goal ? costOf(goal.points) : 0;
  const shown = isValid && points > 0 ? points : outcomeTitle && goal ? goal.points : 0;
  const targets = affordable > 0 ? [...jumps, { points: affordable, label: 'Najviše' }] : jumps;

  return (
    <form className="ks-invest" aria-label={label} onSubmit={(event) => {
      event.preventDefault();
      if (canInvest) onSubmit(points, cost);
    }}>
      <p className="ks-invest-fund"><span>{fund.label}</span> <strong>{formatEur(fund.amount)}</strong></p>
      <FundNote fund={fund} goal={goal ? { ...goal, cost: goalCost } : null} missing={goalCost - fund.amount} />
      <div className="ks-invest-track">
        <input type="range" min="0" max={Math.max(1, affordable)} step="1" value={isValid ? Math.min(points, affordable) : 0}
          disabled={affordable < 1} aria-label={`${label}: klizač`} aria-valuetext={`${isValid ? points : 0} ${unit}, ${formatEur(cost)}`}
          onChange={(event) => setPoints(event.target.value)} />
        <span className="ks-invest-ticks" aria-hidden="true">
          {ticks.map((tick) => <i key={tick.points} title={tick.label} style={{ '--at': tick.points / Math.max(1, affordable) }} />)}
        </span>
      </div>
      {targets.length ? (
        <div className="ks-invest-jumps" role="group" aria-label="Ciljevi na klizaču">
          {targets.map((target) => (
            <button key={target.label} type="button" aria-pressed={points === target.points} onClick={() => setPoints(target.points)}>
              <strong>{target.label}</strong> <span>{formatEur(costOf(target.points))}</span>
            </button>
          ))}
        </div>
      ) : null}
      <div className="ks-invest-row">
        <label htmlFor={inputId}>{unit}</label>
        <input id={inputId} type="number" min="0" max={max} step="1" value={text} onChange={(event) => setPoints(event.target.value)} />
        <span className={`ks-invest-cost${note.isBad ? ' is-bad' : ''}`} role="status">{note.text}</span>
        <GameButton variant="primary" type="submit" disabled={!canInvest}>{isBusy ? 'Ulaganje...' : submitLabel}</GameButton>
      </div>
      {renderEffect && outcomeTitle ? <p className="ks-invest-outcome">{outcomeTitle}{shown > 0 ? ` (+${shown.toLocaleString('sr-RS')}${unit === 'XP' ? ' XP' : ''})` : ''}</p> : null}
      {renderEffect ? <dl className="ks-invest-effect">{renderEffect(shown, shown > 0 ? costOf(shown) : 0)}</dl> : null}
    </form>
  );
}

// Jedan podatak učinka: sada → poslije, sa napomenom.
function InvestEffect({ label, before, after = null, note = null, onlyAfter = false }) {
  const plain = onlyAfter ? after ?? before : before;
  return (
    <div>
      <dt>{label}</dt>
      <dd>{onlyAfter || after === null || after === before ? plain : <>{before} <span aria-label="na">→</span> <strong>{after}</strong></>}</dd>
      {note ? <small>{note}</small> : null}
    </div>
  );
}

export { InvestEffect };
export default InvestSlider;
