import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { filterAndSortOffers } from '../../utils/marketOffersUi';
import { describeMarketOffer, hasOfferFilters, nextOfferSortKey, OFFER_QUERY, offerTableSort, readOfferFilters } from '../../utils/marketDeskUi';
import { countByCategory } from '../../utils/weaponCategoryUi';
import { DataTable, GameButton } from '../ui';
import MarketCategoryFilter from './MarketCategoryFilter';
import MarketOfferDetail from './MarketOfferDetail';
import MarketOfferFilters from './MarketOfferFilters';
import offerColumns from './marketOfferColumns';

// Registar ponuda Nabavke (REQ-SW-1326, Issue #806): kategorije se prelamaju bez skrola, karakteristike su u redu,
// a zaglavlje kolone i izbor "Sortiraj" mijenjaju isto sortiranje.
function MarketOffersDesk({ offers, companies, timeline, buyer, armyReady, onRequest, onStartTender }) {
  const [params, setParams] = useSearchParams();
  const filters = readOfferFilters(params);
  const counts = useMemo(() => countByCategory(offers), [offers]);
  const statusById = useMemo(() => new Map(offers.map((offer) => [offer.id, describeMarketOffer(offer, buyer)])), [offers, buyer]);
  const inventory = filters.onlyAvailable ? offers.filter(({ id }) => !statusById.get(id).unavailable) : offers;
  const visible = filterAndSortOffers(inventory, filters);
  const columns = useMemo(() => offerColumns(statusById), [statusById]);
  const selected = visible.find(({ id }) => String(id) === params.get('offer')) ?? visible[0];
  const update = (key, value) => setParams((current) => {
    const next = new URLSearchParams(current);
    if (value && value !== 'all') next.set(key, value);
    else next.delete(key);
    return next;
  }, { replace: true });
  const clear = () => setParams((current) => {
    const next = new URLSearchParams(current);
    for (const key of Object.values(OFFER_QUERY)) next.delete(key);
    next.delete('offer');
    return next;
  }, { replace: true });

  return (
    <section className="ks-market-offers" aria-label="Ponude nabavke">
      <div className="ks-market-register ks-plate">
        <MarketCategoryFilter counts={counts} value={filters.category} onChange={(value) => update(OFFER_QUERY.category, value)} />
        <MarketOfferFilters filters={filters} companies={companies} canClear={hasOfferFilters(filters)} onChange={update} onClear={clear} />
        <div className="ks-market-register-rows">
          <DataTable label="Registar ponuda" rows={visible} columns={columns} stickyHeader selectedKey={selected?.id}
            sort={offerTableSort(filters.sortKey)} onSortChange={(column) => update(OFFER_QUERY.sortKey, nextOfferSortKey(filters.sortKey, column))}
            rowProps={(offer) => ({ 'data-offer-id': offer.id })} onSelect={(offer) => update('offer', offer.id)}
            emptyTitle="Nema ponuda" emptyMessage={offers.length ? 'Nijedna ponuda ne odgovara izabranim filterima.' : 'Nema artikala na tržištu.'}
            emptyAction={offers.length ? <GameButton size="small" onClick={clear}>Poništi filtere</GameButton> : null} />
        </div>
        <div className="ks-market-register-foot">
          <small className="ks-market-count" aria-live="polite">{visible.length} od {offers.length} ponuda</small>
          {buyer && armyReady && onStartTender ? (
            <GameButton size="small" onClick={() => onStartTender(filters.category === 'all' ? null : filters.category)}>Raspiši tender</GameButton>
          ) : null}
        </div>
      </div>
      <aside className="ks-market-detail ks-plate ks-scroll" aria-label="Izabrana ponuda">
        {selected ? <MarketOfferDetail offer={selected} timeline={timeline} status={statusById.get(selected.id)} onRequest={onRequest}
          needsArmy={Boolean(buyer) && armyReady === false}
          onFilterCompany={String(selected.companyId) !== filters.companyId ? () => update(OFFER_QUERY.companyId, selected.companyId) : null}
          onStartTender={buyer && armyReady && onStartTender ? () => onStartTender(selected.category) : null} />
          : <p className="ks-tone-quiet">Nema izabrane ponude.</p>}
      </aside>
    </section>
  );
}

export default MarketOffersDesk;
