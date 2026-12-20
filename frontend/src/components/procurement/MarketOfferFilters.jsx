import { offerSortOptions } from '../../utils/marketOffersUi';
import { OFFER_QUERY } from '../../utils/marketDeskUi';
import { GameButton } from '../ui';

// Pretraga, kompanija, sortiranje i dostupnost iznad registra ponuda, sa vidljivim nazivima (REQ-SW-1326).
function MarketOfferFilters({ filters, companies, canClear, onChange, onClear }) {
  return (
    <div className="ks-market-filters">
      <span className="ks-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21" /></svg>
        <input type="search" aria-label="Pretraga ponuda" value={filters.search} placeholder="Artikl ili kompanija"
          onChange={(event) => onChange(OFFER_QUERY.search, event.target.value)} />
      </span>
      <label className="ks-market-field">
        <span>Kompanija</span>
        <select value={filters.companyId} aria-label="Kompanija proizvođač" onChange={(event) => onChange(OFFER_QUERY.companyId, event.target.value)}>
          <option value="all">Sve kompanije</option>
          {companies.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label className="ks-market-field">
        <span>Sortiraj</span>
        <select value={filters.sortKey} aria-label="Sortiranje" onChange={(event) => onChange(OFFER_QUERY.sortKey, event.target.value)}>
          {offerSortOptions(filters.sortKey).map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="ks-market-toggle">
        <input type="checkbox" checked={filters.onlyAvailable}
          onChange={(event) => onChange(OFFER_QUERY.onlyAvailable, event.target.checked ? '1' : null)} /> Samo dostupno
      </label>
      {canClear ? <GameButton size="small" variant="ghost" onClick={onClear}>Poništi filtere</GameButton> : null}
    </div>
  );
}

export default MarketOfferFilters;
