import { useState } from 'react';
import { buildNegotiationDiff } from '../../utils/negotiationDiffUi';
import { DataTable, GameButton } from '../ui';

const COLUMNS = [
  { key: 'label', label: 'Uslov', rowHeader: true },
  { key: 'offer', label: 'Ponuda', align: 'right' },
  { key: 'mine', label: 'Tražim', align: 'right', render: (row) => `${row.estimate && row.changed ? '≈ ' : ''}${row.mine}` },
  { key: 'diff', label: 'Razlika', align: 'right', render: (row) => <span className={row.tone ? `is-${row.tone}` : undefined}>{row.diff}</span> }
];

// Razlika između ponude i kontraponude; mijenja se dok igrač upisuje (REQ-SW-1386). Prvo samo ono što se mijenja,
// a svi uslovi na dugme (REQ-SW-1463).
function NegotiationDifference({ negotiation, variant, parameter, value, timeline }) {
  const [showAll, setShowAll] = useState(false);
  const rows = buildNegotiationDiff({ negotiation, variant, parameter, value, timeline });
  if (rows.length === 0) return null;
  const changed = rows.filter((row) => row.changed);
  const visible = showAll ? rows : changed;
  return (
    <section className="negotiation-diff" aria-label="Razlika između ponude i kontraponude">
      <header>
        <h5>Razlika</h5>
        <GameButton size="small" variant="ghost" aria-pressed={showAll} onClick={() => setShowAll(!showAll)}>Svi uslovi</GameButton>
      </header>
      {visible.length > 0 ? (
        <DataTable label="Razlika po uslovima" columns={COLUMNS} rows={visible} rowKey="key"
          rowClassName={(row) => [row.main ? 'is-main' : '', row.changed ? 'is-changed' : ''].filter(Boolean).join(' ') || undefined} />
      ) : <p className="ui-muted">Tražiš isto što piše u ponudi.</p>}
      {changed.some((row) => row.estimate) ? <p className="ui-muted">≈ procjena; tačan iznos daje kompanija.</p> : null}
    </section>
  );
}

export default NegotiationDifference;
