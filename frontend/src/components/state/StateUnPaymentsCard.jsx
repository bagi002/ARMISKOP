import { formatEur, formatPercent } from '../../utils/cityEconomyUi';
import { sumGroup } from '../../utils/stateFinanceUi';
import DashCard from './DashCard';

function Row({ label, value, hint }) {
  return (
    <li>
      <span>{label}{hint ? <small>{hint}</small> : null}</span>
      <strong>{value}</strong>
    </li>
  );
}

// Koliko drzava placa UN: taksa, kazne, dobrovoljne uplate i otplata MMF kredita (REQ-SW-264).
function StateUnPaymentsCard({ un, lastTurn }) {
  const lastTurnUn = lastTurn.hasData ? sumGroup(lastTurn, 'un') : null;
  return (
    <DashCard title="Placanja UN" meta={un.isMember ? 'clanica UN' : 'nije clanica UN'} className="state-un-pay-card">
      <ul className="state-finance-rows">
        {un.isMember ? (
          <>
            <Row label="UN taksa" value={formatPercent(un.taxPercent, 1)} hint="od bruto prihoda po potezu" />
            <Row label="Taksa sledeceg obracuna" value={formatEur(un.estimatedTax)} hint="procena" />
            {un.estimatedFine > 0 ? <Row label="Kazna sledeceg obracuna" value={formatEur(un.estimatedFine)} hint={`krsenja: ${un.violationCount}`} /> : null}
          </>
        ) : null}
        {lastTurnUn !== null ? <Row label="UN i MMF u poslednjem potezu" value={formatEur(lastTurnUn)} /> : null}
      </ul>
      <h3 className="state-loan-heading">Ukupno placeno od pocetka</h3>
      <ul className="state-finance-rows">
        <Row label="UN taksa" value={formatEur(un.paid.tax)} />
        <Row label="UN kazne" value={formatEur(un.paid.fine)} />
        <Row label="Dobrovoljne uplate" value={formatEur(un.paid.manual)} />
        <Row label="Otplata MMF kredita" value={formatEur(un.paid.imfRepaid)} />
      </ul>
    </DashCard>
  );
}

export default StateUnPaymentsCard;
