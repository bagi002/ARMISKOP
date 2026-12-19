import { buildYearOptions, resolveComparisonLabel, resolveYearEmptyText, resolveYearNote } from '../../utils/stateEconomyViewUi';
import { GamePanel } from '../ui';
import StateLedgerTable from './StateLedgerTable';

const KINDS = [{ key: 'income', label: 'Prihodi' }, { key: 'expense', label: 'Rashodi' }];
const EXPENSE_NOTE = ' Rate nabavke dospjele na početku sljedećeg poteza ulaze u taj potez.';

function Segmented({ label, options, value, onChange }) {
  return (
    <div className="se-segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.key} type="button" className={option.key === value ? 'is-active' : ''} aria-pressed={option.key === value}
          title={option.hint} onClick={() => onChange(option.key)}>{option.label}</button>
      ))}
    </div>
  );
}

// Knjiga prihoda ili rashoda izabrane godine po grupama i stavkama (REQ-SW-263, REQ-SW-265, REQ-SW-273);
// vrstu i godinu bira Tok novca (REQ-SW-623), pa ih postavlja i klik na tok ili na godinu u grafiku.
function StateLedgerView({ record, kind, onKindChange, yearIndex, onYearChange }) {
  const options = buildYearOptions(record).map((option) => ({ key: option.index, label: option.label, hint: option.hint }));
  const activeIndex = options.some((option) => option.key === yearIndex) ? yearIndex : 0;
  const ledger = (kind === 'income' ? record.years.income : record.years.expense)[activeIndex];
  const emptyText = resolveYearEmptyText(ledger, kind);
  const note = resolveYearNote(ledger);
  return (
    <GamePanel className="se-ledger" eyebrow="Knjiga" title={kind === 'income' ? 'Od čega država zarađuje' : 'Na šta država troši'} chamfered={false}>
      <div className="se-ledger-controls">
        <Segmented label="Vrsta knjige" options={KINDS} value={kind} onChange={onKindChange} />
        <Segmented label="Izbor godine" options={options} value={activeIndex} onChange={onYearChange} />
      </div>
      {note ? <p className="so-note">{note}{kind === 'expense' && ledger.isInProgress ? EXPENSE_NOTE : ''}</p> : null}
      {emptyText ? <p className="so-note">{emptyText}</p> : <StateLedgerTable ledger={ledger} kind={kind} comparisonLabel={resolveComparisonLabel(ledger)} />}
    </GamePanel>
  );
}

export default StateLedgerView;
