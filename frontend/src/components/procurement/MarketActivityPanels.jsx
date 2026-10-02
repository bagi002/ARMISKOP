import { COMPANY_STATUS_LABELS } from '../../utils/companyUi';
import { categoryLabel, formatInteger, formatMoney, formatPercent, formatTurn } from '../../utils/procurementUi';

const ANNOUNCEMENT_LABELS = { expansion: 'Prosirenje kapaciteta', family: 'Nova porodica', category: 'Ulazak u kategoriju' };

// Najave kompanija, pouzdanost isporuka i javni registar isporuka (REQ-SW-171).
function MarketActivityPanels({ overview }) {
  const timeline = overview.timeline;

  return (
    <div className="procurement-activity-grid">
      <section className="panel-card">
        <h3>Najave kompanija</h3>
        {overview.announcements.length === 0 ? <p className="muted-text">Nema najava.</p> : (
          <ul className="procurement-feed">
            {overview.announcements.map((entry) => (
              <li key={entry.id}>
                <strong>{entry.companyName}</strong>: {ANNOUNCEMENT_LABELS[entry.kind] ?? entry.kind} · {categoryLabel(entry.category)}
                <span className="muted-text"> · ocekivano {formatTurn(entry.expectedTurn, timeline)}{entry.status !== 'announced' ? ' · ostvareno' : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel-card">
        <h3>Pouzdanost isporuka (12 poteza)</h3>
        <ul className="procurement-feed">
          {overview.reliability.map((entry) => (
            <li key={entry.companyId}>
              <strong>{entry.companyName}</strong>: na vreme {formatPercent(entry.onTimeRate, 0)}
              <span className={`procurement-badge status-${entry.status}`}>{COMPANY_STATUS_LABELS[entry.status] ?? entry.status}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel-card procurement-register">
        <h3>Registar isporuka</h3>
        {overview.register.length === 0 ? <p className="muted-text">Jos nema isporuka.</p> : (
          <table className="procurement-mini-table">
            <thead><tr><th>Potez</th><th>Kompanija</th><th>Proizvod</th><th>Kupac</th><th>Kom</th><th>Vrednost</th></tr></thead>
            <tbody>
              {overview.register.map((event) => (
                <tr key={event.id}>
                  <td>{formatTurn(event.turn, timeline)}</td>
                  <td>{event.companyName}</td>
                  <td>{event.productName}</td>
                  <td>{event.stateName}</td>
                  <td>{formatInteger(event.quantity)}</td>
                  <td>{formatMoney(event.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

export default MarketActivityPanels;
