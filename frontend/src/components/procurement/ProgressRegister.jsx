import { formatMoney, formatTurn } from '../../utils/procurementUi';
import { Chip, DataTable } from '../ui';

const KIND_LABELS = { negotiation: 'Pregovor', tender: 'Tender' };
const byText = (read) => ({ sortable: true, sortValue: read });

function progressColumns(timeline) {
  return [
    { key: 'kind', label: 'Vrsta', ...byText((row) => row.kind), render: (row) => <span className={`ks-progress-kind is-${row.kind}`}>{KIND_LABELS[row.kind]}</span> },
    {
      key: 'title', label: 'Predmet', rowHeader: true, longText: true, ...byText((row) => row.title),
      render: (row) => <><strong>{row.title}</strong><span className="ui-muted procurement-subline">{row.detail}</span></>
    },
    {
      key: 'deadline', label: 'Rok', className: 'ks-progress-turn', ...byText((row) => row.deadline ?? Number.MAX_SAFE_INTEGER),
      render: (row) => (row.deadline === null ? '—' : formatTurn(row.deadline, timeline))
    },
    { key: 'value', label: 'Vrijednost od', numeric: true, ...byText((row) => row.value ?? 0), render: (row) => (row.value === null ? '—' : formatMoney(row.value)) },
    { key: 'status', label: 'Stanje', ...byText((row) => row.status.label), render: (row) => <Chip tone={row.status.tone}>{row.status.label}</Chip> }
  ];
}

// Pregovori i tenderi kupca u jednoj tabeli (REQ-SW-1458); red se bira klikom ili Enterom, a detalj je desno.
function ProgressRegister({ rows, timeline, selectedKey, onSelect, scope, emptyAction }) {
  const isClosed = scope === 'closed';
  return (
    <DataTable label="Pregovori i tenderi" columns={progressColumns(timeline)} rows={rows} rowKey="key" selectedKey={selectedKey} onSelect={onSelect}
      className="ks-progress-table" emptyTitle={isClosed ? 'Nema završenih predmeta' : 'Ništa nije u toku'}
      emptyMessage={isClosed ? 'Ovdje ostaju potpisani, istekli i otkazani pregovori i tenderi.' : 'Pregovor počinješ dugmetom „Zatraži ponudu“ na kartici Ponude, a tender raspisuješ ovdje.'}
      emptyAction={isClosed ? null : emptyAction} />
  );
}

export default ProgressRegister;
