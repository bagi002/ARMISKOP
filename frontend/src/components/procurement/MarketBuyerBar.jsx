import { formatMoney } from '../../utils/procurementUi';

// Traka „Kupujes za“: drzava kupac, budzet i ugovorne obaveze narednih 8 poteza (REQ-SW-160, REQ-SW-163).
function MarketBuyerBar({ buyers, buyerStateId, buyer, onBuyerChange }) {
  const obligations = buyer?.obligationsTotal ?? 0;
  const budget = buyer?.budget ?? 0;

  return (
    <section className="panel-card procurement-buyer-bar">
      <label>
        Kupujes za
        <select value={buyerStateId ?? ''} onChange={(event) => onBuyerChange(event.target.value)}>
          <option value="">Pregled bez kupca</option>
          {buyers.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </label>
      {buyer ? (
        <dl className="procurement-buyer-facts">
          <div><dt>Budzet</dt><dd>{formatMoney(budget)}</dd></div>
          <div><dt>Obaveze (8 poteza)</dt><dd>{formatMoney(obligations)}</dd></div>
          <div><dt>Dospelo neplaceno</dt><dd className={buyer.overdue > 0 ? 'procurement-negative' : ''}>{formatMoney(buyer.overdue)}</dd></div>
          <div><dt>Slobodno posle obaveza</dt><dd className={budget - obligations < 0 ? 'procurement-negative' : ''}>{formatMoney(budget - obligations)}</dd></div>
          {buyer.marketBan ? <div><dt>UN</dt><dd className="procurement-negative">Zabrana kupovine</dd></div> : null}
        </dl>
      ) : (
        <p className="muted-text">Izaberi drzavu da bi video njene uslove i pregovore i trazio ponude. Potpisani ugovori su na stranici vojske (Nabavke vojske).</p>
      )}
    </section>
  );
}

export default MarketBuyerBar;
