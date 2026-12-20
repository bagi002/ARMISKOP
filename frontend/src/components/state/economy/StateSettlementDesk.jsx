import { useId, useState } from 'react';
import { expectedInflow, resolvePotCoverage } from '../../../utils/stateBudgetPotsUi';
import {
  buildSettlementEntries, formatSettlementAmount, resolveDeskSettlement, resolveEntryDestination, resolveSettlementEntry
} from '../../../utils/stateSettlementDeskUi';
import { GameButton } from '../../ui';
import { StateConfirmedSettlement, StateSettlementHeading } from './StateSettlementSheet';

function SettlementPot({ pot, income }) {
  const { key, label, share, balance, mandatory } = pot;
  const expected = Number.isFinite(income) ? expectedInflow(income, share) : null;
  const after = expected !== null && Number.isFinite(balance) && Number.isFinite(mandatory)
    ? resolvePotCoverage(pot, expected).after : null;
  return (
    <li data-pot={key}>
      <span>{label}</span>
      <strong>{share}%</strong>
      <small>Priliv {formatSettlementAmount(expected)}</small>
      <small className={after < 0 ? 'ks-tone-bad' : undefined}>
        {after < 0 ? `Manjak ${formatSettlementAmount(-after)}` : `Poslije ${formatSettlementAmount(after)}`}
      </small>
    </li>
  );
}

function SettlementAllocation({ budgets, onOpen }) {
  const pots = budgets?.categories ?? [];
  const income = budgets?.expectedIncome;
  return (
    <section className="ks-economy-allocation">
      <header className="ks-economy-panel-head">
        <h4>Raspodjela priliva</h4>
        {budgets ? <GameButton size="small" onClick={onOpen}>Otvori raspodjelu</GameButton> : null}
      </header>
      {pots.length ? (
        <>
          <div className="ks-economy-ribbon" aria-hidden="true">
            {pots.filter(({ share }) => share > 0).map(({ key, share }) => (
              <i key={key} data-pot={key} style={{ flexGrow: share }} />
            ))}
          </div>
          <ul className="ks-economy-pots">
            {pots.map((pot) => <SettlementPot key={pot.key} pot={pot} income={income} />)}
          </ul>
        </>
      ) : <p className="ks-tone-quiet">Raspodjela nije dostupna.</p>}
    </section>
  );
}

function SettlementEntries({ title, entries, available, selected, onSelect, detailId }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h4 id={headingId}>{title}</h4>
      {entries.length ? (
        <ul className="ks-economy-entries">
          {entries.map((entry) => (
            <li key={entry.id}>
              <button type="button" aria-pressed={entry.id === selected} aria-controls={detailId} onClick={() => onSelect(entry.id)}>
                <span>{entry.label}</span>
                <strong>{formatSettlementAmount(entry.amount)}</strong>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="ks-economy-empty">{available ? 'Nema stavki za obračun.' : 'Podaci nisu dostupni.'}</p>}
    </section>
  );
}

function SettlementEntryDetail({ entry, views, onOpenView, onOpenLedger }) {
  if (!entry) return <p>Detalj će se prikazati kad postoji stavka obračuna.</p>;
  const destination = resolveEntryDestination(entry, views);
  return (
    <>
      <p className="ks-tone-quiet">{entry.kind === 'income' ? 'Očekivani priliv' : 'Dospjelo plaćanje'}{entry.isEstimate ? ' · procjena' : ''}</p>
      <h5>{entry.label}</h5>
      <strong className="ks-economy-entry-amount">{formatSettlementAmount(entry.amount)}</strong>
      {entry.detail ? <p>{entry.detail}</p> : null}
      <GameButton variant="primary" size="small" onClick={() => destination.kind ? onOpenLedger(destination.kind) : onOpenView(destination.key)}>
        {destination.label}
      </GameButton>
    </>
  );
}

function StateSettlementDesk({ finances, state, simulation, views, onOpenView, onOpenLedger }) {
  const [selected, setSelected] = useState(null);
  const detailId = useId();
  const { record, isLoading, error, reload } = finances;
  const settlement = resolveDeskSettlement(record, state.budget);
  const entries = buildSettlementEntries(record);
  const entry = resolveSettlementEntry(entries, selected, settlement.after);

  return (
    <div className="ks-economy-settlement">
      <StateSettlementHeading settlement={settlement} simulation={record?.simulation ?? simulation}
        stale={Boolean(record && (isLoading || error))} isLoading={isLoading} error={error} onRetry={reload} />
      <div className="ks-economy-work">
        <div className="ks-plate ks-scroll ks-economy-money">
          <SettlementAllocation budgets={record?.budgets} onOpen={() => onOpenView('budgets')} />
          <div className="ks-economy-flows">
            <SettlementEntries title="Očekivani prilivi" entries={entries.income} available={settlement.inflow !== null}
              selected={entry?.id} onSelect={setSelected} detailId={detailId} />
            <SettlementEntries title="Dospjela plaćanja" entries={entries.expense} available={settlement.outflow !== null}
              selected={entry?.id} onSelect={setSelected} detailId={detailId} />
          </div>
        </div>
        <aside className="ks-plate ks-scroll ks-economy-side">
          <section id={detailId}>
            <h4>Detalj stavke</h4>
            <div className="ks-economy-detail" aria-live="polite">
              <SettlementEntryDetail entry={entry} views={views} onOpenView={onOpenView} onOpenLedger={onOpenLedger} />
            </div>
          </section>
          <StateConfirmedSettlement record={record} onOpenLedger={onOpenLedger} />
        </aside>
      </div>
    </div>
  );
}

export default StateSettlementDesk;
