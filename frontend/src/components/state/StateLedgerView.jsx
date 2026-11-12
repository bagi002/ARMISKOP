import { useState } from 'react';
import { buildYearOptions, resolveComparisonLabel, resolveYearEmptyText, resolveYearNote } from '../../utils/stateEconomyViewUi';
import DashCard from './DashCard';
import StateLedgerTable from './StateLedgerTable';

const TITLES = { income: 'Prihodi po godinama', expense: 'Rashodi po godinama' };
const EXPENSE_NOTE = ' Rate nabavke dospele na pocetku sledeceg poteza ulaze u taj potez.';

// Prihodi ili rashodi izabrane godine po grupama i stavkama: od cega je zaradjeno i na sta je potroseno
// (REQ-SW-263, REQ-SW-265, REQ-SW-273).
function StateLedgerView({ record, kind }) {
  const options = buildYearOptions(record);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const activeIndex = options.some((option) => option.index === selectedIndex) ? selectedIndex : 0;
  const ledger = (kind === 'income' ? record.years.income : record.years.expense)[activeIndex];
  const emptyText = resolveYearEmptyText(ledger, kind);
  const note = resolveYearNote(ledger);

  return (
    <DashCard
      title={TITLES[kind]}
      className="state-ledger-card"
      action={(
        <div className="state-economy-toggle" role="group" aria-label="Izbor godine">
          {options.map((option) => (
            <button
              key={option.index}
              type="button"
              title={option.hint}
              className={activeIndex === option.index ? 'active' : ''}
              onClick={() => setSelectedIndex(option.index)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    >
      {note ? <p className="muted-text state-economy-note">{note}{kind === 'expense' && ledger.isInProgress ? EXPENSE_NOTE : ''}</p> : null}
      {emptyText
        ? <p className="muted-text state-flow-empty">{emptyText}</p>
        : <StateLedgerTable ledger={ledger} kind={kind} comparisonLabel={resolveComparisonLabel(ledger)} />}
    </DashCard>
  );
}

export default StateLedgerView;
