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

// Jednačina sljedećeg obračuna u jednom redu, u traci Ekonomije (REQ-SW-1296, REQ-SW-1348). Ostaje na svim karticama
// sekcije. Iznos poslije obračuna stoji samo u računici, a nalaz kaže da li kasa raste (REQ-SW-1449), pa se posljedica raspodjele i dugova vidi bez povratka na Obračun.
function StateSettlementStrip({ settlement, simulation, stale, error, isLoading, onRetry }) {
  const headingId = useId();
  const { budget, inflow, outflow, after, balance } = settlement;
  const shortage = after < 0;
  const tone = shortage ? 'bad' : after === null ? undefined : 'good';
  const issue = after === null ? 'Procjena nije dostupna' : shortage
    ? `Nedostaje ${formatSettlementAmount(-after)}`
    : balance > 0 ? 'Kasa raste' : balance < 0 ? 'Kasa pada, ali pokriva plaćanja' : 'Kasa ostaje ista';
  const status = after === null ? (isLoading ? 'Učitavanje procjene…' : 'Nedostupan podatak')
    : stale ? (error ? 'Prethodna procjena · osvježavanje nije uspjelo' : 'Prethodna procjena · osvježavanje…')
    : 'Procjena';
  const period = resolveSettlementPeriod(simulation?.currentYear, simulation?.currentMonth, simulation?.turnNumber);

  return (
    <section className="ks-economy-strip" aria-labelledby={headingId}>
      <div className="ks-economy-finding">
        <p title={`Sljedeći obračun · ${period} · ${status}`}>
          Sljedeći obračun · {period} · <span role="status">{status}</span>
        </p>
        <h3 id={headingId} className={tone ? `ks-tone-${tone}` : undefined}>{issue}</h3>
      </div>
      {error ? <GameButton size="small" busy={isLoading} onClick={onRetry}>Osvježi procjenu</GameButton> : null}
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

export { StateConfirmedSettlement, StateSettlementStrip };
