import { buildNegotiationDiff } from '../../utils/negotiationDiffUi';
import { DataTable } from '../ui';

const COLUMNS = [
  { key: 'label', label: 'Uslov', rowHeader: true },
  { key: 'offer', label: 'Ponuda', align: 'right' },
  { key: 'mine', label: 'Tražim', align: 'right', render: (row) => `${row.estimate && row.changed ? '≈ ' : ''}${row.mine}` },
  { key: 'diff', label: 'Razlika', align: 'right', render: (row) => <span className={row.tone ? `is-${row.tone}` : undefined}>{row.diff}</span> }
];

// Razlika između ponude i kontraponude; mijenja se dok igrač upisuje (REQ-SW-1386).
function NegotiationDifference({ negotiation, variant, parameter, value, timeline }) {
  const rows = buildNegotiationDiff({ negotiation, variant, parameter, value, timeline });
  return (
    <section className="negotiation-side negotiation-diff" aria-label="Razlika između ponude i kontraponude">
      <h4>Razlika</h4>
      <div className="negotiation-side-scroll">
        <DataTable label="Razlika po uslovima" columns={COLUMNS} rows={rows} rowKey="key" emptyTitle="Nema ponude za poređenje"
          rowClassName={(row) => [row.main ? 'is-main' : '', row.changed ? 'is-changed' : ''].filter(Boolean).join(' ') || undefined} />
        <p className="ui-muted">Iznosi sa znakom ≈ su procjena po cijeni iz ponude. Tačnu cijenu i rok daje kompanija u odgovoru.</p>
      </div>
    </section>
  );
}

export default NegotiationDifference;
