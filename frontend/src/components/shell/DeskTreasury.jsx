import useStateFinances from '../../hooks/useStateFinances';
import { formatRoundedCurrency, formatRoundedNumber } from '../../utils/displayNumber';
import { resolveSettlement } from '../../utils/stateEconomyViewUi';

// Novac izabrane države i koliko će se promijeniti na kraju poteza (REQ-SW-1285).
function DeskTreasury({ simulationId, stateId, budget, label, turnNumber }) {
  const { record } = useStateFinances(simulationId, stateId, budget, turnNumber);
  const settlement = record ? resolveSettlement(record) : null;
  const change = settlement ? settlement.after - settlement.budget : null;
  return (
    <div className="gs-hud-stat">
      <span className="gs-slot-label">{label}</span>
      <strong>
        {Number.isFinite(budget) ? formatRoundedCurrency(budget) : '—'}
        {change === null ? null : (
          <span className={`ks-treasury-change ks-tone-${change < 0 ? 'bad' : 'good'}`} title="Promjena poslije obračuna na kraju poteza">
            {' '}{change < 0 ? '−' : '+'}{formatRoundedNumber(Math.abs(change))}
          </span>
        )}
      </strong>
    </div>
  );
}

export default DeskTreasury;
