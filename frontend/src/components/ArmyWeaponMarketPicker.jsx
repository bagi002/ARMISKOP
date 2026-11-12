import { useState } from 'react';
import { marketWeaponCategoryOptions } from '../utils/simulationMarketUi';
import { weaponPurchaseSortOptions } from '../utils/armyWeaponPurchaseCatalogUi';
import { formatCategoryOptionLabel } from '../utils/armyUnPurchaseLimitUi';
import ArmyPurchaseOfferRow from './ArmyPurchaseOfferRow';

const PAGE_SIZE = 6;
function ArmyWeaponMarketPicker({ unPurchasePolicy, selectedCategory, sortKey, weapons, selectedWeaponId,
  onCategoryChange, onSortChange, onSelect, searchRef, timeline, isLoading, loadError, onRetry }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const term = search.trim().toLocaleLowerCase();
  const visible = weapons.filter((weapon) => `${weapon.name} ${weapon.companyName}`.toLocaleLowerCase().includes(term));
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  const start = currentPage * PAGE_SIZE;

  return (
    <section className="army-purchase-catalog" aria-label="Katalog naoruzanja">
      <div className="army-purchase-filters">
        <label className="army-purchase-search"><span>Pretraga</span>
          <input ref={searchRef} type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} placeholder="Model ili kompanija" />
        </label>
        <label><span>Kategorija</span><select value={selectedCategory} onChange={(event) => { onCategoryChange(event.target.value); setPage(0); }}>
          {marketWeaponCategoryOptions.map((option) => <option key={option.value} value={option.value}>{formatCategoryOptionLabel(option, unPurchasePolicy)}</option>)}
        </select></label>
      </div>
      <div className="army-purchase-list-tools">
        <span role="status">{isLoading ? 'Ucitavanje...' : `${visible.length} modela`}</span>
        <label>Sortiraj<select value={sortKey} onChange={(event) => { onSortChange(event.target.value); setPage(0); }}>
          {weaponPurchaseSortOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select></label>
      </div>
      <div className="army-purchase-list" aria-busy={isLoading}>
        {loadError ? <div className="army-purchase-empty" role="alert"><p>{loadError}</p><button type="button" className="button secondary" onClick={onRetry}>Pokusaj ponovo</button></div>
          : isLoading ? <p className="army-purchase-empty" role="status">Ucitavanje ponuda kompanija...</p>
          : visible.length ? visible.slice(start, start + PAGE_SIZE).map((weapon) => <ArmyPurchaseOfferRow key={weapon.id} weapon={weapon} timeline={timeline}
            isSelected={Number(weapon.id) === selectedWeaponId} onSelect={onSelect} />)
          : <div className="army-purchase-empty"><p>{weapons.length ? 'Nema modela za ovu pretragu.' : 'Nema ponuda u izabranoj kategoriji.'}</p>
            {search ? <button type="button" className="button ghost" onClick={() => { setSearch(''); setPage(0); }}>Ocisti pretragu</button> : null}</div>}
      </div>
      {!isLoading && !loadError && visible.length > 0 ? <div className="army-purchase-pagination">
        <span>{start + 1}–{Math.min(start + PAGE_SIZE, visible.length)} od {visible.length}</span>
        {pages > 1 ? <nav aria-label="Stranice modela">
          <button type="button" aria-label="Prethodna stranica modela" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>←</button>
          <span>{currentPage + 1} / {pages}</span>
          <button type="button" aria-label="Sljedeca stranica modela" disabled={currentPage + 1 >= pages} onClick={() => setPage(currentPage + 1)}>→</button>
        </nav> : null}
      </div> : null}
      <p className="army-purchase-list-note">Cijena po komadu sa stanja, ako ga ima; inace iz proizvodnje. Klikni red za izbor.</p>
    </section>
  );
}

export default ArmyWeaponMarketPicker;
