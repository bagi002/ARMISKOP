import { formatEur } from '../../utils/cityEconomyUi';
import { answerOptions, counterError, incomeChange, relationChange } from '../../utils/jointDemandUi';
import { Chip, DataTable } from '../ui';
import DemandCounterFields from './DemandCounterFields';

const ANSWERED_LABELS = { confirm: 'Prihvaćeno', counter: 'Poslata kontraponuda', reject: 'Odbijeno', defer: 'Odloženo za sljedeći potez' };
const signed = (value, format = String) => (value > 0 ? `+${format(value)}` : value < 0 ? `−${format(Math.abs(value))}` : '0');

function ContributionCell({ row }) {
  if (row.requested === null) return row.current === null ? '—' : `${row.current}%, bez promjene`;
  return <>{row.current === null ? null : `${row.current}% → `}<strong>{row.requested}%</strong></>;
}

function OutcomeCell({ row, answer, entry }) {
  const income = incomeChange(row, answer, entry?.percent);
  const relation = relationChange(row, answer, entry);
  return (
    <>
      <span className={relation < 0 ? 'negative' : 'positive'}>odnos {signed(relation)}</span>
      {income ? <small>{signed(income, formatEur)} po potezu</small> : null}
    </>
  );
}

function AnswerCell({ row, entry, disabled, onAnswer }) {
  if (row.result && !row.result.isOpen) {
    if (row.result.status === 'failed') return <span className="negative" role="alert">Nije izvršeno. {row.result.message}</span>;
    return <span>{row.result.status === 'answered' ? ANSWERED_LABELS[entry?.answer] : row.result.message}</span>;
  }
  const isCounter = entry?.answer === 'counter';
  const error = counterError(row, entry);
  return (
    <div className="joint-demand-answer">
      <select aria-label={`Odgovor: ${row.name}`} value={entry?.answer ?? ''} disabled={disabled} onChange={(event) => onAnswer(row, { answer: event.target.value })}>
        {answerOptions().map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      {isCounter ? (
        <>
          <DemandCounterFields terms={row.terms} draft={entry} name={row.name} disabled={disabled} onChange={(patch) => onAnswer(row, patch)} />
          {error ? <span className="negative" role="alert">{error}</span> : <OutcomeCell row={row} answer="counter" entry={entry} />}
        </>
      ) : null}
      {row.result ? <span className="negative" role="alert">{row.result.message}</span> : null}
    </div>
  );
}

// Uporedna tabela zahtjeva republika (REQ-SW-1410): šta ko traži, posljedica oba odgovora i odgovor u istom redu.
function JointDemandTable({ rows, draft, disabled, onAnswer }) {
  const columns = [
    { key: 'name', label: 'Republika', rowHeader: true, render: (row) => <>{row.name}{row.isDifferent ? <Chip tone="gold">Drugačiji zahtjev</Chip> : null}</> },
    { key: 'relation', label: 'Odnos', numeric: true, render: (row) => (row.relation === null ? '—' : signed(row.relation)) },
    { key: 'requested', label: 'Doprinos', cellClassName: () => 'is-nowrap', render: (row) => <ContributionCell row={row} /> },
    { key: 'rights', label: 'Tražena prava', longText: true, render: (row) => (row.rights.length ? row.rights.join(' · ') : 'ne traži') },
    { key: 'accept', label: 'Prihvatiš', render: (row) => <OutcomeCell row={row} answer="confirm" /> },
    { key: 'reject', label: 'Odbiješ', render: (row) => <OutcomeCell row={row} answer="reject" /> },
    { key: 'answer', label: 'Odgovor', render: (row) => <AnswerCell row={row} entry={draft[row.id]} disabled={disabled} onAnswer={onAnswer} /> }
  ];
  return (
    <DataTable columns={columns} rows={rows} label="Zahtjevi republika" stickyHeader wrapClassName="joint-demand-table"
      rowClassName={(row) => (row.isDifferent ? 'is-different' : undefined)} />
  );
}

export default JointDemandTable;
