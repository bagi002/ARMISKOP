import { formatMoney, formatTurn } from '../../utils/procurementUi';

// Kalendar rata po potezima (REQ-SW-180): obligations = [{ turn, amount }].
function ObligationsCalendar({ title, obligations, timeline }) {
  if (!obligations?.length) return null;
  const maxAmount = Math.max(1, ...obligations.map((entry) => entry.amount));

  return (
    <div className="procurement-calendar">
      <h3>{title}</h3>
      <div className="procurement-calendar-grid">
        {obligations.map((entry) => (
          <div key={entry.turn} className="procurement-calendar-cell">
            <span className="muted-text">{formatTurn(entry.turn, timeline)}</span>
            <div className="procurement-calendar-bar" style={{ height: `${Math.round((entry.amount / maxAmount) * 48)}px` }} />
            <strong>{entry.amount > 0 ? formatMoney(entry.amount) : '-'}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export default ObligationsCalendar;
