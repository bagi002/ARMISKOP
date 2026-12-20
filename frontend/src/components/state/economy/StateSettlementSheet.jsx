import { useId } from 'react';
import { formatSettlementAmount, resolveLastConfirmed, resolveSettlementPeriod } from '../../../utils/stateSettlementDeskUi';
import { GameButton } from '../../ui';
import StateLastTurnSpendCard from './StateLastTurnSpendCard';

function SettlementMetric({ label, value, tone, signed, operator }) {
  return (
    <div className={`ks-economy-metric${tone ? ` ks-tone-${tone}` : ''}`}>
      <dt>{label}</dt>
      <dd>
        {formatSettlementAmount(value, signed)}
        {operator ? <span aria-hidden="true" className="ks-economy-operator">{operator}</span> : null}
      </dd>
    </div>
  );
}

function StateSettlementHeading({ settlement, simulation, stale, error, isLoading, onRetry }) {
  const headingId = useId();
  const { budget, inflow, outflow, after, balance } = settlement;
  const shortage = after < 0;
  const tone = shortage ? 'bad' : after === null ? undefined : 'good';
  const issue = after === null ? 'Procjena nije dostupna' : shortage
    ? `Nedostaje ${formatSettlementAmount(-after)}`
    : after === 0 ? 'Riznica pokriva dospjele obaveze' : `Ostaje ${formatSettlementAmount(after)}`;
  const status = after === null ? (isLoading ? 'Učitavanje procjene…' : 'Nedostupan podatak')
    : stale ? (error ? 'Prethodna procjena · osvježavanje nije uspjelo' : 'Prethodna procjena · osvježavanje…')
    : 'Procjena';

  return (
    <section className="ks-plate ks-economy-heading" aria-labelledby={headingId}>
      <div className="ks-economy-meta">
        <strong>Sljedeći obračun</strong>
        <span>{resolveSettlementPeriod(simulation?.currentYear, simulation?.currentMonth, simulation?.turnNumber)}</span>
        <span className="ks-economy-estimate" role="status">{status}</span>
      </div>
      <div className="ks-economy-finding">
        <h3 id={headingId} className={tone ? `ks-tone-${tone}` : undefined}>{issue}</h3>
        {error ? <GameButton size="small" busy={isLoading} onClick={onRetry}>Osvježi procjenu</GameButton> : null}
      </div>
      <dl className="ks-economy-equation" aria-label="Računica obračuna">
        <SettlementMetric label="Riznica" value={budget} operator="+" />
        <SettlementMetric label="Očekivani prilivi" value={inflow} operator="−" />
        <SettlementMetric label="Dospjela plaćanja" value={outflow} operator="=" />
        <SettlementMetric label="Poslije obračuna" value={after} tone={tone} />
        <SettlementMetric label="Saldo obračuna" value={balance} signed />
      </dl>
    </section>
  );
}

function StateConfirmedSettlement({ record, onOpenLedger, showExpenseDetails = false }) {
  const confirmed = resolveLastConfirmed(record);
  return (
    <section className="ks-economy-confirmed">
      <h4>{confirmed ? 'Potvrđeni obračun' : 'Nema potvrđenog obračuna'}</h4>
      {confirmed ? (
        <>
          <p>{confirmed.period}</p>
          <dl>
            <SettlementMetric label="Knjiženi prihodi" value={confirmed.incomes} />
            <SettlementMetric label="Knjiženi rashodi" value={confirmed.expenses} />
          </dl>
        </>
      ) : null}
      {showExpenseDetails ? <StateLastTurnSpendCard expenses={record.expenses} detailsOnly /> : null}
      {onOpenLedger ? <GameButton size="small" onClick={() => onOpenLedger('expense')}>Otvori knjigu</GameButton> : null}
    </section>
  );
}

export { StateConfirmedSettlement, StateSettlementHeading };
