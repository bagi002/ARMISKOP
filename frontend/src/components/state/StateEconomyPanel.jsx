import { formatEur } from '../../utils/cityEconomyUi';
import { buildIncomeSegments, formatShare } from '../../utils/stateEconomyStatsUi';
import DashCard from './DashCard';

const SEGMENT_COLORS = Object.freeze({
  territory: '#6fa8dc',
  tax: '#57bb8a',
  factory: '#f6b26b',
  diaspora: '#c27ba0',
  confederation: '#8e7cc3'
});

// Kratak prikaz prihoda po potezu: ukupno i izvori u jednom redu svaki; detalji su u kartici Ekonomija (REQ-SW-259).
function StateEconomyPanel({ state, onOpen }) {
  const segments = buildIncomeSegments(state.turnIncomeBreakdown);
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  const action = <button type="button" className="button ghost" onClick={onOpen}>Ekonomija →</button>;

  return (
    <DashCard title="Prihod po potezu" meta="procena" action={action} className="state-summary-card">
      <strong className="state-summary-value positive">+{formatEur(total)}</strong>
      {segments.length > 0 ? (
        <ul className="state-summary-list">
          {segments.map((segment) => (
            <li key={segment.key}>
              <span className="state-stats-dot" style={{ background: SEGMENT_COLORS[segment.tone] }} aria-hidden="true" />
              <span className="state-summary-name">{segment.label}</span>
              <span className="state-summary-amount">{formatEur(segment.value)}</span>
              <small>{formatShare(segment.percent)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted-text">Drzava trenutno nema prihod po potezu.</p>
      )}
    </DashCard>
  );
}

export default StateEconomyPanel;
