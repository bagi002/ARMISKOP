import { useMemo, useState } from 'react';
import { OFFER_SORT_OPTIONS, filterAndSortOffers } from '../../utils/marketOffersUi';
import { countByCategory } from '../../utils/weaponCategoryUi';
import MarketCategoryChips from '../market/MarketCategoryChips';
import WeaponOfferCard from '../market/WeaponOfferCard';
import { EmptyState, GameButton } from '../ui';
import MarketOffersTable from './MarketOffersTable';

const VIEW_STORAGE_KEY = 'armiskop.market.view';
const DEFAULT_FILTERS = Object.freeze({ search: '', category: 'all', companyId: 'all', onlyAvailable: false, sortKey: 'value_desc' });

function readView() {
  try { return window.localStorage.getItem(VIEW_STORAGE_KEY) === 'table' ? 'table' : 'cards'; } catch { return 'cards'; }
}

// Kartica „Ponude“: kartice naoruzanja ili tabela; svaka kupovina ide preko ugovora (REQ-SW-160, REQ-SW-161, REQ-SW-256).
// Prazan rezultat filtera nudi „Poništi filtere“ (REQ-SW-1050).
function MarketOffersTab({ offers, companies, timeline, canRequest, onRequest }) {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [view, setView] = useState(readView);
  const visible = useMemo(() => filterAndSortOffers(offers, filters), [offers, filters]);
  const counts = useMemo(() => countByCategory(offers), [offers]);
  const update = (key, value) => setFilters((previous) => ({ ...previous, [key]: value }));
  const changeView = (next) => {
    setView(next);
    try { window.localStorage.setItem(VIEW_STORAGE_KEY, next); } catch { /* localStorage nije dostupan */ }
  };

  return (
    <section className="market-offers">
      <MarketCategoryChips counts={counts} value={filters.category} onChange={(category) => update('category', category)} />
      <div className="market-offers-toolbar">
        <input type="search" className="market-offers-search" aria-label="Pretraga ponuda" value={filters.search} placeholder="Traži naziv, porodicu ili kompaniju" onChange={(event) => update('search', event.target.value)} />
        <select value={filters.companyId} aria-label="Kompanija" onChange={(event) => update('companyId', event.target.value)}>
          <option value="all">Sve kompanije</option>
          {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
        </select>
        <select value={filters.sortKey} aria-label="Sortiranje" onChange={(event) => update('sortKey', event.target.value)}>
          {OFFER_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <label className="market-offers-toggle">
          <input type="checkbox" checked={filters.onlyAvailable} onChange={(event) => update('onlyAvailable', event.target.checked)} />
          Samo dostupno
        </label>
        <span className="market-offers-count" aria-live="polite">Prikazano {visible.length} od {offers.length}</span>
        <div className="market-view-switch" role="group" aria-label="Prikaz">
          <GameButton size="small" variant={view === 'cards' ? 'primary' : 'ghost'} aria-pressed={view === 'cards'} onClick={() => changeView('cards')}>Kartice</GameButton>
          <GameButton size="small" variant={view === 'table' ? 'primary' : 'ghost'} aria-pressed={view === 'table'} onClick={() => changeView('table')}>Tabela</GameButton>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState title="Nema ponuda" message={offers.length ? 'Nijedna ponuda ne odgovara izabranim filterima.' : 'Kompanije još nemaju naoružanje na tržištu.'}
          action={offers.length ? <GameButton onClick={() => setFilters(DEFAULT_FILTERS)}>Poništi filtere</GameButton> : null} />
      ) : null}
      {visible.length > 0 && view === 'cards' ? (
        <div className="weapon-card-grid">
          {visible.map((offer) => <WeaponOfferCard key={offer.id} offer={offer} timeline={timeline} canRequest={canRequest} onRequest={onRequest} />)}
        </div>
      ) : null}
      {visible.length > 0 && view === 'table' ? (
        <MarketOffersTable offers={visible} timeline={timeline} canRequest={canRequest} onRequest={onRequest} />
      ) : null}
    </section>
  );
}

export default MarketOffersTab;
