import { useState } from 'react';
import { ACTION_LABELS, DECISION_FILTERS } from '../../utils/companyAgentUi';
import { DECISION_STATUS_LABELS, SOURCE_LABELS } from '../../utils/companyUi';
import { formatTurn } from '../../utils/procurementUi';

// Dnevnik odluka agenta: sjednice uprave, koraci ucenja i GM intervencije, sa filterom po izvoru (REQ-SW-165, REQ-SW-170).
function CompanyDecisionLog({ decisions, timeline }) {
  const [filterKey, setFilterKey] = useState('all');
  const [hidePrices, setHidePrices] = useState(true);
  const filter = DECISION_FILTERS.find((entry) => entry.key === filterKey) ?? DECISION_FILTERS[0];
  const visible = decisions.filter((decision) => (!filter.sources || filter.sources.includes(decision.source))
    && !(hidePrices && decision.actionType === 'SET_TARGET_ADJUSTMENT'));

  return (
    <section className="panel-card">
      <div className="market-toolbar">
        <h3>Dnevnik odluka ({visible.length} od {decisions.length})</h3>
        <div className="procurement-segmented">
          {DECISION_FILTERS.map((entry) => (
            <button key={entry.key} type="button" className={`button ${filterKey === entry.key ? 'secondary' : 'ghost'}`} onClick={() => setFilterKey(entry.key)}>
              {entry.label}
            </button>
          ))}
        </div>
        <label className="procurement-checkbox">
          <input type="checkbox" checked={hidePrices} onChange={(event) => setHidePrices(event.target.checked)} />
          Sakrij rutinske korekcije cena
        </label>
      </div>
      {visible.length === 0 ? <p className="muted-text">Nema odluka za izabrani filter.</p> : (
        <div className="companies-scroll-box">
          <table className="procurement-mini-table">
            <thead><tr><th>Potez</th><th>Odluka</th><th>Izvor</th><th>Status</th><th>Razlog</th></tr></thead>
            <tbody>
              {visible.map((decision) => (
                <tr key={decision.id} className={decision.status === 'rejected' ? 'procurement-row-muted' : ''}>
                  <td>{formatTurn(decision.turn, timeline)}</td>
                  <td title={decision.actionType}>{ACTION_LABELS[decision.actionType] ?? decision.actionType}</td>
                  <td>{SOURCE_LABELS[decision.source] ?? decision.source}</td>
                  <td>{DECISION_STATUS_LABELS[decision.status] ?? decision.status}</td>
                  <td>{decision.reason}{decision.rejectionReason ? ` — odbijeno: ${decision.rejectionReason}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default CompanyDecisionLog;
