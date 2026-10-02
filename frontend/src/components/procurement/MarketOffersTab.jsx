import { useMemo, useState } from 'react';
import { OFFER_SORT_OPTIONS, filterAndSortOffers } from '../../utils/marketOffersUi';
import { marketWeaponCategoryOptions } from '../../utils/simulationMarketUi';
import MarketOffersTable from './MarketOffersTable';

// Kartica „Ponude“: svaka kupovina ide preko ugovora sa jednom kompanijom (REQ-SW-160, REQ-SW-161).
function MarketOffersTab({ offers, companies, canRequest, onRequest }) {
  const [filters, setFilters] = useState({ search: '', category: 'all', companyId: 'all', onlyAvailable: false, sortKey: 'value_desc' });
  const visible = useMemo(() => filterAndSortOffers(offers, filters), [offers, filters]);
  const update = (key, value) => setFilters((previous) => ({ ...previous, [key]: value }));

  return (
    <section className="panel-card market-overview-card">
      <div className="market-toolbar">
        <label className="market-search-label">
          Pretraga
          <input type="search" value={filters.search} placeholder="Naziv, porodica ili kompanija" onChange={(event) => update('search', event.target.value)} />
        </label>
        <label className="market-filter-label">
          Kategorija
          <select value={filters.category} onChange={(event) => update('category', event.target.value)}>
            <option value="all">Sve kategorije</option>
            {marketWeaponCategoryOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="market-filter-label">
          Kompanija
          <select value={filters.companyId} onChange={(event) => update('companyId', event.target.value)}>
            <option value="all">Sve kompanije</option>
            {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
          </select>
        </label>
        <label className="market-filter-label">
          Sortiranje
          <select value={filters.sortKey} onChange={(event) => update('sortKey', event.target.value)}>
            {OFFER_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="procurement-checkbox">
          <input type="checkbox" checked={filters.onlyAvailable} onChange={(event) => update('onlyAvailable', event.target.checked)} />
          Samo dostupno kupcu
        </label>
        <p className="muted-text market-result-count">Prikazano: {visible.length} / {offers.length}</p>
      </div>
      <MarketOffersTable offers={visible} canRequest={canRequest} onRequest={onRequest} />
    </section>
  );
}

export default MarketOffersTab;
