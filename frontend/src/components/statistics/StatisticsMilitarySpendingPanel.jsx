import { useMemo } from 'react';
import {
  buildMilitarySpendingRows, describeMilitarySpendingYear, formatCompactMoney, formatGdpShare, resolveShareScale
} from '../../utils/militarySpendingUi';
import { formatRoundedCurrency } from '../../utils/displayNumber';
import { DataTable, EmptyState, FillBar, GamePanel } from '../ui';

function StateName({ row }) {
  return (
    <span className="economy-state-name">
      <span className="map-legend-swatch" style={{ background: row.color }} aria-hidden="true" />
      {row.label}
      {row.isConfederation ? <span className="ui-muted"> (konfederacija)</span> : null}
      {row.isPartial ? <span className="ui-muted" title="Za dio poteza te godine nema evidencije prihoda ili rashoda."> *</span> : null}
    </span>
  );
}

function ShareCell({ row, scale }) {
  const ratio = scale > 0 && row.gdpPercent !== null ? row.gdpPercent / scale : null;
  return (
    <span className="stats-military-share">
      <span className="stats-cell-value">{formatGdpShare(row.gdpPercent)}</span>
      <FillBar ratio={ratio} className="stats-military-bar" label={`Udio u odnosu na najveći procenat (${row.label})`} />
    </span>
  );
}

function money(value) {
  return <span title={value === null ? undefined : formatRoundedCurrency(value)}>{formatCompactMoney(value)}</span>;
}

function buildColumns(scale) {
  return [
    { key: 'label', label: 'Država', sortable: true, rowHeader: true, longText: true, render: (row) => <StateName row={row} /> },
    { key: 'gdpPercent', label: '% BDP-a', sortable: true, numeric: true, render: (row) => <ShareCell row={row} scale={scale} /> },
    { key: 'amount', label: 'Za vojsku', sortable: true, numeric: true, render: (row) => money(row.amount) },
    { key: 'gdp', label: 'BDP (bruto prihod)', sortable: true, numeric: true, render: (row) => money(row.gdp) }
  ];
}

// Izdvajanja za vojsku prethodne završene godine: % BDP-a i iznos po državi (REQ-SW-1103..1105).
function StatisticsMilitarySpendingPanel({ spending }) {
  const rows = useMemo(() => buildMilitarySpendingRows(spending), [spending]);
  const columns = useMemo(() => buildColumns(resolveShareScale(rows)), [rows]);
  const title = spending?.hasData ? `Izdvajanja za vojsku u ${spending.year}. godini` : 'Izdvajanja za vojsku';
  return (
    <GamePanel className="economy-card stats-card stats-military-spending" title={title}>
      {spending?.hasData ? (
        <>
          <p className="so-note stats-metric-note">{describeMilitarySpendingYear(spending)}</p>
          <DataTable
            className="states-table economy-table stats-military-table"
            wrapClassName="states-table-wrap"
            label={title}
            columns={columns}
            rows={rows}
            initialSort={{ key: 'gdpPercent', direction: 'desc' }}
            emptyTitle="Nema država"
            emptyMessage="Nijedna država nema snimak za tu godinu."
          />
          <p className="so-note stats-metric-note">
            Vojni rashodi: nabavka, kupovina i modernizacija naoružanja, održavanje, plate vojnika i vazduhoplovne baze.
            BDP je bruto prihod države u toj godini. Zvjezdica označava godinu sa nepotpunom evidencijom.
          </p>
        </>
      ) : (
        <EmptyState title="Godina još nije završena" message={describeMilitarySpendingYear(spending)} />
      )}
    </GamePanel>
  );
}

export default StatisticsMilitarySpendingPanel;
