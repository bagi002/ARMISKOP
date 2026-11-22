import { useRef, useState } from 'react';
import { resolveExpenseColor, resolveIncomeColor } from '../../../utils/stateFinanceUi';
import { buildSettlementBars } from '../../../utils/stateSettlementUi';
import { buildYearChartRows } from '../../../utils/stateMoneyFlowUi';
import StateLedgerView from '../StateLedgerView';
import StateFlowPanel from './StateFlowPanel';
import StateLastTurnSpendCard from './StateLastTurnSpendCard';
import StateYearChart from './StateYearChart';

// Tema "Tok novca" (REQ-SW-623; zamjenjuje Pregled, Prihode i Rashode): sta stize i sta se placa pri sljedecem
// obracunu po kategoriji, prihodi i rashodi po godinama i knjiga izabrane vrste i godine.
// Kompaktan pregled proslog poteza (REQ-SW-663); detalji u modalu.
function StateMoneyFlowView({ record, initialLedgerKind = 'expense', hideLastTurn = false }) {
  const [kind, setKind] = useState(initialLedgerKind);
  const [yearIndex, setYearIndex] = useState(0);
  const ledgerRef = useRef(null);
  const bars = buildSettlementBars(record);
  const showLedger = (nextKind, nextYear = yearIndex) => {
    setKind(nextKind);
    setYearIndex(nextYear);
    ledgerRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };
  return (
    <div className="se-flow-view">
      {hideLastTurn ? null : (
        <StateLastTurnSpendCard expenses={record.expenses} isConfederation={Boolean(record.state?.isConfederation)} />
      )}
      <div className="se-flow-pair">
        <StateFlowPanel title="Stize pri obracunu" tone="in" bar={bars.inflow} items={record.incomeForecast.items} colorOf={resolveIncomeColor}
          emptyText="Nema ocekivanih priliva." onOpenLedger={() => showLedger('income')} ledgerLabel="Knjiga prihoda" />
        <StateFlowPanel title="Placa se pri obracunu" tone="out" bar={bars.outflow} items={record.obligations.items} colorOf={resolveExpenseColor}
          emptyText="Drzava nema automatskih placanja." onOpenLedger={() => showLedger('expense')} ledgerLabel="Knjiga rashoda" />
      </div>
      <StateYearChart rows={buildYearChartRows(record)} selectedIndex={yearIndex} onSelectYear={(index) => showLedger(kind, index)} />
      <div ref={ledgerRef}>
        <StateLedgerView record={record} kind={kind} onKindChange={setKind} yearIndex={yearIndex} onYearChange={setYearIndex} />
      </div>
    </div>
  );
}

export default StateMoneyFlowView;
