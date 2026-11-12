import {
  PHASE_LABELS,
  POSITION_LABELS,
  categoryLabel,
  formatInteger,
  formatLeadTime,
  formatMoney,
  formatSignedPercent,
  formatStats
} from '../../utils/procurementUi';
import { describeListing, resolveListedDate } from '../../utils/productLifecycleUi';

function ListedCell({ offer, timeline }) {
  const date = resolveListedDate(offer, timeline);
  if (!date) return '-';
  return (
    <span className="market-listed-cell">
      <strong>{date.year}</strong>
      <span className="muted-text procurement-subline">{String(date.month).padStart(2, '0')}/{date.year} · {describeListing(offer)}</span>
    </span>
  );
}

// Tabela ponuda: cena sa stanja i iz proizvodnje, zaliha, rok i razlog korekcije cene (REQ-SW-160).
function MarketOffersTable({ offers, timeline, canRequest, onRequest }) {
  if (offers.length === 0) {
    return <p className="muted-text">Nema ponuda za izabrane filtere.</p>;
  }

  return (
    <div className="market-table-wrap">
      <table className="market-table procurement-offers-table">
        <thead>
          <tr>
            <th>Proizvod</th>
            <th>Kompanija</th>
            <th>Na trzistu od</th>
            <th>ATK / DEF / HP</th>
            <th>Pozicija · faza</th>
            <th>Cena sa stanja</th>
            <th>Iz proizvodnje</th>
            <th>Korekcija</th>
            <th>Na stanju</th>
            <th>Rok</th>
            <th>Akcija</th>
          </tr>
        </thead>
        <tbody>
          {offers.map((offer) => (
            <tr key={offer.id} className={offer.unavailableReason ? 'procurement-row-muted' : ''}>
              <td>
                <strong>{offer.name}</strong>
                <span className="muted-text procurement-subline">{categoryLabel(offer.category)} · porodica {offer.family}</span>
              </td>
              <td>{offer.companyName}</td>
              <td><ListedCell offer={offer} timeline={timeline} /></td>
              <td>{formatStats(offer)}</td>
              <td>{POSITION_LABELS[offer.position] ?? offer.position} · {PHASE_LABELS[offer.phase] ?? offer.phase}</td>
              <td>{offer.freeStock > 0 ? formatMoney(offer.stockPrice) : '-'}</td>
              <td>{offer.canProduce ? formatMoney(offer.price) : '-'}</td>
              <td><span className={offer.adjustmentReason ? 'procurement-help' : ''} title={offer.adjustmentReason ?? ''}>{formatSignedPercent(offer.marketAdjustment)}</span></td>
              <td>
                {formatInteger(offer.freeStock)}
                {offer.negotiationHeldUnits > 0 ? <span className="muted-text procurement-subline" title="Otvoreni pregovori se racunaju kao potpisane narudzbe">u pregovorima: {formatInteger(offer.negotiationHeldUnits)}</span> : null}
              </td>
              <td>{formatLeadTime(offer)}</td>
              <td>
                {offer.unavailableReason ? (
                  <span className="muted-text">{offer.unavailableReason}</span>
                ) : (
                  <button type="button" className="button secondary" disabled={!canRequest} onClick={() => onRequest(offer)}
                    title={canRequest ? '' : 'Prvo izaberi drzavu kupca.'}>
                    Zatrazi ponudu
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default MarketOffersTable;
