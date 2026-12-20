import { useEffect, useRef, useState } from 'react';
import { resolveExpenseColor, resolveIncomeColor } from '../../../utils/stateFinanceUi';
import { scrollToElement } from '../../../utils/scrollToElement';
import { buildSettlementBars } from '../../../utils/stateSettlementUi';
import { buildYearChartRows } from '../../../utils/stateMoneyFlowUi';
import StateLedgerView from '../StateLedgerView';
import StateFlowPanel from './StateFlowPanel';
import StateLastTurnSpendCard from './StateLastTurnSpendCard';
import StateYearChart from './StateYearChart';

// Tema "Tok novca" (REQ-SW-623; zamjenjuje Pregled, Prihode i Rashode): sta stize i sta se placa pri sljedecem
// obracunu po kategoriji, prihodi i rashodi po godinama i knjiga izabrane vrste i godine.
// Kompaktan pregled proslog poteza (REQ-SW-663); detalji u modalu.
// Vrsta knjige dolazi iz URL-a (REQ-SW-1193). Precica (isLedgerRequested) dovodi do knjige i daje joj fokus.
function StateMoneyFlowView({ record, ledgerKind, onLedgerKindChange, onOpenLedger, isLedgerRequested = false, onLedgerShown, hideLastTurn = false, ledgerOnly = false }) {
  const [yearIndex, setYearIndex] = useState(0);
  const ledgerRef = useRef(null);
  const bars = ledgerOnly ? null : buildSettlementBars(record);
  const scrollToLedger = () => scrollToElement(ledgerRef.current, { block: 'start' });
  const selectYear = (index) => {
    setYearIndex(index);
    scrollToLedger();
  };
  useEffect(() => {
    if (!isLedgerRequested) return;
    ledgerRef.current?.focus({ preventScroll: true });
    scrollToLedger();
    onLedgerShown();
  }, [isLedgerRequested, onLedgerShown]);
  return (
    <div className="se-flow-view">
      {hideLastTurn ? null : (
        <StateLastTurnSpendCard expenses={record.expenses} isConfederation={Boolean(record.state?.isConfederation)} />
      )}
      {bars ? <div className="se-flow-pair">
        <StateFlowPanel title="Stiže pri obračunu" tone="in" bar={bars.inflow} items={record.incomeForecast.items} colorOf={resolveIncomeColor}
          emptyText="Nema očekivanih priliva." onOpenLedger={() => onOpenLedger('income')} ledgerLabel="Knjiga prihoda" />
        <StateFlowPanel title="Plaća se pri obračunu" tone="out" bar={bars.outflow} items={record.obligations.items} colorOf={resolveExpenseColor}
          emptyText="Država nema automatskih plaćanja." onOpenLedger={() => onOpenLedger('expense')} ledgerLabel="Knjiga rashoda" />
      </div> : null}
      <StateYearChart rows={buildYearChartRows(record)} selectedIndex={yearIndex} onSelectYear={selectYear} />
      <section ref={ledgerRef} tabIndex={-1} className="state-task-destination" aria-label={ledgerKind === 'income' ? 'Knjiga prihoda' : 'Knjiga rashoda'}>
        <StateLedgerView record={record} kind={ledgerKind} onKindChange={onLedgerKindChange} yearIndex={yearIndex} onYearChange={setYearIndex} />
      </section>
    </div>
  );
}

export default StateMoneyFlowView;
