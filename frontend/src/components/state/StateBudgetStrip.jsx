import { formatEur } from '../../utils/cityEconomyUi';
import { resolveSettlement } from '../../utils/stateEconomyViewUi';

function Tile({ sign, label, value, hint, tone = '' }) {
  return (
    <div className={`state-budget-tile ${tone}`}>
      <span>{sign ? <b aria-hidden="true">{sign}</b> : null}{label}</span>
      <strong>{formatEur(value)}</strong>
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

// Budzet sada + sta stize - sta se placa = budzet posle sledeceg obracuna (REQ-SW-269).
function StateBudgetStrip({ record }) {
  const settlement = resolveSettlement(record);
  return (
    <section className="state-budget-strip" aria-label="Budzet i sledeci obracun">
      <Tile label="Budzet sada" value={settlement.budget} />
      <Tile sign="+" label="Stize pri obracunu" value={settlement.inflow} hint="porez, fabrike, teritorija, rate datih kredita" tone="is-in" />
      <Tile sign="-" label="Placa se pri obracunu" value={settlement.outflow} hint="odrzavanje, rate, UN, univerziteti, nabavka" tone="is-out" />
      <Tile
        sign="="
        label="Budzet posle obracuna"
        value={settlement.after}
        hint="procena na trenutnom stanju"
        tone={settlement.after < 0 ? 'is-result is-negative' : 'is-result'}
      />
    </section>
  );
}

export default StateBudgetStrip;
