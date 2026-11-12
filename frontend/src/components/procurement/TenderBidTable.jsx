import { formatInteger, formatMoney } from '../../utils/procurementUi';

// Ponude kompanija na tenderu, rangirane po oceni; odbijene ponude sa razlogom (REQ-SW-288, REQ-SW-292).
const BID_KIND_LABELS = { product: 'Iz proizvodnje', development: 'Razvoj i proizvodnja' };
const BID_STATUS_LABELS = { offered: 'Ponuda', won: 'Izabrana', lost: 'Nije izabrana', declined: 'Bez ponude', cancelled: 'Otkazano', expired: 'Isteklo' };

function formatStats(bid) {
  if (bid.attack === null) return '-';
  const points = bid.points === null || bid.points === undefined ? '' : ` · ${bid.points.toFixed(1)} p/kom`;
  return `${formatInteger(bid.attack)} / ${formatInteger(bid.defense)} / ${formatInteger(bid.health)}${points}`;
}

function formatDelivery(bid, fromTurn) {
  if (bid.firstDeliveryTurn === null) return '-';
  const first = Math.max(0, bid.firstDeliveryTurn - fromTurn);
  const last = Math.max(0, bid.lastDeliveryTurn - fromTurn);
  if (last === 0) return 'odmah';
  return first === last ? `za ${last} poteza` : `za ${first}-${last} poteza`;
}

// Varijanta kao kod direktne ponude (REQ-SW-300); manja kolicina od trazene je istaknuta.
function VariantLine({ bid, tender }) {
  const label = bid.details?.variantLabel;
  const partial = bid.quantity < tender.quantity;
  if (!label && !partial) return null;
  return (
    <span className="muted-text procurement-subline">
      {label ? `Varijanta: ${label}` : ''}{label && partial ? ' · ' : ''}
      {partial ? <strong>{formatInteger(bid.quantity)} od {formatInteger(tender.quantity)} kom</strong> : ''}
    </span>
  );
}

function TenderBidTable({ tender, busyKey, onAward }) {
  const offered = tender.bids.filter((bid) => bid.status !== 'declined');
  const declined = tender.bids.filter((bid) => bid.status === 'declined');

  return (
    <div className="tender-bids">
      {offered.length === 0 ? <p className="muted-text">Nijedna kompanija nije dala ponudu.</p> : (
        <div className="market-table-wrap">
          <table className="market-table">
            <thead>
              <tr><th>Kompanija</th><th>Vrsta</th><th>Model</th><th>N/O/Z · poeni</th><th>Cena i avans</th><th>Isporuka</th><th>Ocena</th><th /></tr>
            </thead>
            <tbody>
              {offered.map((bid) => (
                <tr key={bid.id} className={bid.status === 'won' ? 'tender-bid-won' : ''}>
                  <td><strong>{bid.companyName}</strong></td>
                  <td>{BID_KIND_LABELS[bid.kind] ?? bid.kind}</td>
                  <td>
                    {bid.productName ?? <span className="muted-text">novi model</span>}
                    <VariantLine bid={bid} tender={tender} />
                  </td>
                  <td>{formatStats(bid)}</td>
                  <td className="tender-bid-price">
                    <span>Po komadu: <strong>{formatMoney(bid.unitPrice)}</strong></span>
                    <span>Ukupno: <strong>{formatMoney(bid.totalValue)}</strong></span>
                    <span>Avans: <strong>{formatMoney(bid.advanceAmount)}</strong> ({Math.round(bid.advanceShare * 100)}%)</span>
                  </td>
                  <td>{formatDelivery(bid, tender.createdTurn)}</td>
                  <td>{bid.score === null ? '-' : bid.score.toFixed(2)}</td>
                  <td>
                    {tender.status === 'open' && bid.status === 'offered' ? (
                      <button type="button" className="button primary" disabled={Boolean(busyKey)} onClick={() => onAward(tender.id, bid.id)}>
                        {busyKey === `award:${bid.id}` ? 'Potpisivanje...' : 'Izaberi'}
                      </button>
                    ) : <span className={`procurement-status status-${bid.status}`}>{BID_STATUS_LABELS[bid.status] ?? bid.status}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {declined.length > 0 ? (
        <details className="tender-declined">
          <summary>Bez ponude ({declined.length})</summary>
          <ul>
            {declined.map((bid) => <li key={bid.id}><strong>{bid.companyName}</strong>: {bid.reason}</li>)}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

export default TenderBidTable;
