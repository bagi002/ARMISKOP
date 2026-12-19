import { useState } from 'react';
import { ACTION_LABELS, DECISION_FILTERS } from '../../utils/companyAgentUi';
import { DECISION_STATUS_LABELS, SOURCE_LABELS } from '../../utils/companyUi';
import { formatTurn } from '../../utils/procurementUi';
import { DataTable, GameButton, GamePanel } from '../ui';

// Dnevnik odluka agenta: sjednice uprave, koraci ucenja i GM intervencije, sa filterom po izvoru (REQ-SW-165, REQ-SW-170, REQ-SW-633).
function CompanyDecisionLog({ decisions, timeline }) {
  const [filterKey, setFilterKey] = useState('all');
  const [hidePrices, setHidePrices] = useState(true);
  const filter = DECISION_FILTERS.find((entry) => entry.key === filterKey) ?? DECISION_FILTERS[0];
  const visible = decisions.filter((decision) => (!filter.sources || filter.sources.includes(decision.source))
    && !(hidePrices && decision.actionType === 'SET_TARGET_ADJUSTMENT'));
  const columns = [
    { key: 'turn', label: 'Potez', render: (decision) => formatTurn(decision.turn, timeline) },
    { key: 'actionType', label: 'Odluka', render: (decision) => <span title={decision.actionType}>{ACTION_LABELS[decision.actionType] ?? decision.actionType}</span> },
    { key: 'source', label: 'Izvor', render: (decision) => SOURCE_LABELS[decision.source] ?? decision.source },
    { key: 'status', label: 'Status', render: (decision) => DECISION_STATUS_LABELS[decision.status] ?? decision.status },
    { key: 'reason', label: 'Razlog', render: (decision) => `${decision.reason}${decision.rejectionReason ? ` — odbijeno: ${decision.rejectionReason}` : ''}` }
  ];

  return (
    <GamePanel eyebrow="Agent" title={`Dnevnik odluka (${visible.length} od ${decisions.length})`} chamfered={false}>
      <div className="co-toolbar">
        <div className="co-inline">
          {DECISION_FILTERS.map((entry) => (
            <GameButton key={entry.key} onClick={() => setFilterKey(entry.key)} variant={filterKey === entry.key ? 'secondary' : 'ghost'}>
              {entry.label}
            </GameButton>
          ))}
        </div>
        <label className="procurement-checkbox">
          <input type="checkbox" checked={hidePrices} onChange={(event) => setHidePrices(event.target.checked)} />
          Sakrij rutinske korekcije cijena
        </label>
      </div>
      <div className="companies-scroll-box">
        <DataTable columns={columns} rows={visible} label="Dnevnik odluka" emptyTitle="Nema odluka" emptyMessage="Nema odluka za izabrani filter."
          rowClassName={(decision) => (decision.status === 'rejected' ? 'procurement-row-muted' : undefined)} />
      </div>
    </GamePanel>
  );
}

export default CompanyDecisionLog;
