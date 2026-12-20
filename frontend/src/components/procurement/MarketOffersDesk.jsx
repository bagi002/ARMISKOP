import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { OFFER_SORT_OPTIONS, filterAndSortOffers } from '../../utils/marketOffersUi';
import { describeMarketOffer, OFFER_QUERY, readOfferFilters } from '../../utils/marketDeskUi';
import { categoryLabel } from '../../utils/procurementUi';
import { categoryTone, countByCategory } from '../../utils/weaponCategoryUi';
import MarketCategoryChips from '../market/MarketCategoryChips';
import WeaponCategoryArt from '../market/WeaponCategoryArt';
import { Chip, DataTable, GameButton } from '../ui';
import MarketOfferDetail from './MarketOfferDetail';

function offerColumns(statusById) {
  return [
    { key: 'name', label: 'Artikl', longText: true, rowHeader: true, render: (offer) => (
      <div className="ks-market-row-product">
        <span className={`ks-market-thumb weapon-card-art tone-${categoryTone(offer.category)}`}>
          <WeaponCategoryArt category={offer.category} className="chip" />
        </span>
        <span><strong>{offer.name}</strong><small>{offer.companyName} · {categoryLabel(offer.category)}</small></span>
      </div>
    ) },
    { key: 'stock', label: 'Dostupnost', render: (offer) => {
      const status = statusById.get(offer.id);
      return <Chip tone={status.tone} title={status.reason}>{status.label}</Chip>;
    } },
    { key: 'price', label: 'Cijena / kom', numeric: true, render: (offer) => statusById.get(offer.id).price },
    { key: 'lead', label: 'Rok', render: (offer) => statusById.get(offer.id).lead }
  ];
}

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
        <MarketCategoryChips counts={counts} value={filters.category} onChange={(value) => update(OFFER_QUERY.category, value)} />
        <div className="ks-market-search">
          <input type="search" aria-label="Pretraga ponuda" value={filters.search} placeholder="Artikl ili kompanija"
            onChange={(event) => update(OFFER_QUERY.search, event.target.value)} />
          <select value={filters.companyId} aria-label="Kompanija proizvođač" onChange={(event) => update(OFFER_QUERY.companyId, event.target.value)}>
            <option value="all">Sve kompanije</option>
            {companies.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
          <select value={filters.sortKey} aria-label="Sortiranje" onChange={(event) => update(OFFER_QUERY.sortKey, event.target.value)}>
            {OFFER_SORT_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
          <label className="market-offers-toggle"><input type="checkbox" checked={filters.onlyAvailable}
            onChange={(event) => update(OFFER_QUERY.onlyAvailable, event.target.checked ? '1' : null)} /> Samo dostupno</label>
        </div>
        <div className="ks-market-register-rows">
          <DataTable label="Registar ponuda" rows={visible} columns={columns} stickyHeader selectedKey={selected?.id}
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
