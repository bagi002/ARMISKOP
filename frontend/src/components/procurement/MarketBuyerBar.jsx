import { Link } from 'react-router-dom';
import { formatMoney } from '../../utils/procurementUi';

// Traka „Kupujes za“: drzava kupac, budzet i ugovorne obaveze narednih 8 poteza (REQ-SW-160, REQ-SW-163, REQ-SW-256).
function BuyerFacts({ buyer }) {
  const budget = buyer.budget ?? 0;
  const obligations = buyer.obligationsTotal ?? 0;
  const free = budget - obligations;
  return (
    <dl className="market-buyer-facts">
      <div><dt>{buyer.budgetLabel ?? 'Budzet'}</dt><dd>{formatMoney(budget)}</dd></div>
      <div><dt>Obaveze 8 pot.</dt><dd>{formatMoney(obligations)}</dd></div>
      <div className={free < 0 ? 'bad' : 'good'}><dt>Slobodno</dt><dd>{formatMoney(free)}</dd></div>
      {buyer.overdue > 0 ? <div className="bad"><dt>Dospelo</dt><dd>{formatMoney(buyer.overdue)}</dd></div> : null}
      {buyer.marketBan ? <div className="bad"><dt>UN</dt><dd>Zabrana kupovine</dd></div> : null}
    </dl>
  );
}

function MarketBuyerBar({ simulationId, buyers, buyerStateId, buyer, openNegotiations, onBuyerChange, onOpenNegotiations }) {
  return (
    <section className="market-buyer-bar">
      <label className="market-buyer-select">
        <span>Kupujes za</span>
        <select value={buyerStateId ?? ''} onChange={(event) => onBuyerChange(event.target.value)}>
          <option value="">Samo pregled</option>
          {buyers.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </label>
      {buyer ? <BuyerFacts buyer={buyer} /> : <p className="muted-text market-buyer-hint">Izaberi drzavu kupca da bi narucivao.</p>}
      <div className="market-buyer-links">
        {openNegotiations > 0 ? (
          <button type="button" className="button secondary" onClick={onOpenNegotiations}>Otvoreni pregovori: {openNegotiations}</button>
        ) : null}
        {buyer ? <Link className="button ghost" to={`/simulations/${simulationId}/states/${buyerStateId}?tab=armies`}>Vojske drzave</Link> : null}
      </div>
    </section>
  );
}

export default MarketBuyerBar;
