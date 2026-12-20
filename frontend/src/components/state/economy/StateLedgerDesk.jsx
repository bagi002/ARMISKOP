import { useEffect, useRef } from 'react';
import { resolveComparisonLabel, resolveYearNote } from '../../../utils/stateEconomyViewUi';
import { buildYearChartRows } from '../../../utils/stateMoneyFlowUi';
import { buildLedgerPeriods, resolveLedgerDetail, resolveLedgerTransfers, resolveRelatedLedgerView } from '../../../utils/stateLedgerDeskUi';
import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { scrollToElement } from '../../../utils/scrollToElement';
import { DataTable, EmptyState, GameButton } from '../../ui';
import StateLedgerTable from '../StateLedgerTable';
import { StateConfirmedSettlement } from './StateSettlementSheet';
import StateYearChart from './StateYearChart';

function LedgerTransactions({ transactions, kind }) {
  if (transactions === null) return null;
  return (
    <section className="ks-ledger-transactions">
      <h5>Evidencija transfera</h5>
      <p className="ks-tone-quiet">Datumi unosa iz evidencije partije. Zbir stavke u Knjizi odnosi se na izabrani period igre.</p>
      <DataTable rows={transactions} label="Evidentirani transferi" emptyTitle="Nema evidentiranih transfera" columns={[
        { key: 'counterpart', label: kind === 'income' ? 'Od države' : 'Državi', render: (row) => kind === 'income' ? row.fromStateName : row.toStateName },
        { key: 'mode', label: 'Vrsta', render: (row) => row.mode === 'credit' ? 'Kredit' : 'Pomoć' },
        { key: 'createdAt', label: 'Uneseno', render: (row) => row.createdAt?.slice(0, 10) ?? '—' },
        { key: 'principalAmount', label: 'Iznos', numeric: true, render: (row) => formatSettlementAmount(row.principalAmount) }
      ]} />
    </section>
  );
}

function LedgerDetail({ record, item, period, kind, views, onOpenRelated }) {
  if (!item) return <EmptyState title="Izaberi stavku" message="Otvori red za knjiženi iznos, procjenu i povezane podatke." announce={false} />;
  const target = resolveRelatedLedgerView(views, kind, item.key);
  const selectedTurn = period.ledger.turnNumber;
  const last = record.expenses?.last;
  const actions = kind === 'expense' && selectedTurn === last?.turnNumber
    ? (last?.actions ?? []).filter(({ category }) => category === item.key) : [];
  return (
    <section className="ks-ledger-detail">
      <p className="ks-tone-quiet">{kind === 'income' ? 'Prihod' : 'Rashod'} · {period.label}</p>
      <h4>{item.label}</h4>
      <dl>
        <div><dt>Knjiženo</dt><dd>{formatSettlementAmount(item.booked)}</dd></div>
        {item.estimated > 0 ? <div><dt>Procjena</dt><dd>{formatSettlementAmount(item.estimated)}</dd></div> : null}
        <div><dt>Ukupno</dt><dd>{formatSettlementAmount(item.amount)}</dd></div>
      </dl>
      {target ? <GameButton size="small" onClick={() => onOpenRelated(target.key)}>{target.label}</GameButton> : null}
      {actions.length ? (
        <ul className="ks-ledger-actions">
          {actions.map((action) => <li key={action.key}><span>{action.label}</span><strong>{formatSettlementAmount(action.amount)}</strong></li>)}
        </ul>
      ) : null}
      <LedgerTransactions transactions={resolveLedgerTransfers(record, kind, item.key)} kind={kind} />
    </section>
  );
}

function StateLedgerDesk({ record, kind, selection, updateSelection, views, onOpenRelated, needsFocus, onFocused, refreshError, onRetry }) {
  const ref = useRef(null);
  const periods = buildLedgerPeriods(record, kind);
  const period = periods.find(({ value }) => value === selection.period) ?? periods[0];
  const ledger = period?.ledger;
  const item = resolveLedgerDetail(ledger, selection.entry);

  useEffect(() => {
    if (!needsFocus) return;
    ref.current?.focus({ preventScroll: true });
    scrollToElement(ref.current, { block: 'nearest' });
    onFocused();
  }, [needsFocus, onFocused]);

  const charts = buildYearChartRows(record);
  const note = ledger && period.value.startsWith('year-') ? resolveYearNote(ledger) : null;
  return (
    <div className="ks-ledger-desk">
      <section className="ks-plate ks-ledger-register" ref={ref} tabIndex={-1} aria-label={kind === 'income' ? 'Knjiga prihoda' : 'Knjiga rashoda'}>
        <header className="ks-finance-header">
          <h3>Knjiga</h3>
          <div className="ks-ledger-filters">
            <label>Vrsta
              <select value={kind} onChange={(event) => updateSelection({ ledger: event.target.value, entry: null })}>
                <option value="income">Prihodi</option>
                <option value="expense">Rashodi</option>
              </select>
            </label>
            <label>Period
              <select value={period?.value ?? ''} onChange={(event) => updateSelection({ period: event.target.value, entry: null })}>
                {periods.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
        </header>
        <div className="ks-scroll ks-ledger-scroll">
          {refreshError ? <p className="ks-finance-notice ks-tone-bad" role="status">
            {refreshError} <GameButton size="small" onClick={onRetry}>Osvježi podatke</GameButton>
          </p> : null}
          {note ? <p className="ks-finance-notice">{note}</p> : null}
          {ledger?.hasData && ledger.groups?.length ? (
            <StateLedgerTable ledger={ledger} kind={kind} comparisonLabel={ledger.turnNumber === undefined ? resolveComparisonLabel(ledger) : 'Prethodni potez'}
              selectedEntry={item?.key} onInspect={(entry) => updateSelection({ entry })} />
          ) : <EmptyState title="Nema stavki za ovaj period" announce={false} />}
          {charts.length ? (
            <details className="ks-ledger-chart">
              <summary>Poredi godine</summary>
              <StateYearChart rows={charts} selectedIndex={periods.indexOf(period)} onSelectYear={(index) => updateSelection({ period: periods[index]?.value, entry: null })} />
            </details>
          ) : null}
        </div>
      </section>
      <aside className="ks-plate ks-scroll ks-ledger-inspector">
        <LedgerDetail record={record} item={item} period={period} kind={kind} views={views} onOpenRelated={onOpenRelated} />
        <StateConfirmedSettlement record={record} showExpenseDetails />
      </aside>
    </div>
  );
}

export default StateLedgerDesk;
