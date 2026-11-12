import { NEGOTIATION_STATUS_LABELS, categoryLabel, formatInteger, formatTurn } from '../../utils/procurementUi';

// Kartica „Pregovori“: otvorene i zatvorene ponude kompanija, ukljucujuci proaktivne (REQ-SW-162, REQ-SW-168).
function MarketNegotiationsTab({ negotiations, timeline, onOpen = null, emptyText = 'Nema pregovora za izabranog kupca.' }) {
  if (negotiations.length === 0) {
    return <section className="panel-card"><p className="muted-text">{emptyText}</p></section>;
  }

  return (
    <section className="panel-card">
      <div className="market-table-wrap">
        <table className="market-table">
          <thead>
            <tr><th>#</th><th>Proizvod</th><th>Kompanija</th><th>Kupac</th><th>Kolicina</th><th>Krug</th><th>Nastao</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {negotiations.map((negotiation) => (
              <tr key={negotiation.id}>
                <td>{negotiation.id}</td>
                <td>
                  <strong>{negotiation.productName}</strong>
                  <span className="muted-text procurement-subline">{categoryLabel(negotiation.category)}{negotiation.origin === 'proactive' ? ' · ponuda kompanije' : ''}{negotiation.origin === 'tender' ? ' · tender' : ''}</span>
                </td>
                <td>{negotiation.companyName}</td>
                <td>{negotiation.stateName}</td>
                <td>{formatInteger(negotiation.quantity)}</td>
                <td>{negotiation.round}</td>
                <td>{formatTurn(negotiation.createdTurn, timeline)}</td>
                <td><span className={`procurement-status status-${negotiation.status}`}>{NEGOTIATION_STATUS_LABELS[negotiation.status] ?? negotiation.status}</span></td>
                <td>
                  {onOpen ? (
                    <button type="button" className="button ghost" onClick={() => onOpen(negotiation)}>
                      {negotiation.status === 'offered' ? 'Pregovaraj' : 'Pogledaj'}
                    </button>
                  ) : <span className="muted-text procurement-subline procurement-clamp" title={negotiation.message}>{negotiation.message}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default MarketNegotiationsTab;
