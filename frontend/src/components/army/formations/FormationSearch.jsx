import { BOARD_FILTERS } from '../../../utils/armyFormationBoardUi';
import KomandaSymbol from '../../komanda/KomandaSymbol';
import { GameTabs } from '../../ui';

// Pretraga i filteri (REQ-SW-1361, REQ-SW-1417) stoje iznad spiska na koji se odnose: stabla, tabele ili formacija uz kartu.
// Zadati filter i pretraga ostaju pri prelasku u drugi prikaz.
function FormationSearch({ formations, children = null }) {
  const { counts, view } = formations;
  const filters = BOARD_FILTERS.map(({ key, label }) => ({ key, label, badge: counts[key] }));
  return (
    <div className="ks-formation-search" role="search">
      <label className="ks-search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21" /></svg>
        <input type="search" value={view.search} onChange={(event) => view.setSearch(event.target.value)} placeholder="Jedinica ili grad" aria-label="Pretraži jedinice i gradove" />
      </label>
      <div className="ks-formation-filters">
        <KomandaSymbol name="filter" />
        <GameTabs asFilter label="Prikaži jedinice" tabs={filters} activeKey={view.filter} onChange={view.setFilter} />
      </div>
      {children}
    </div>
  );
}

export default FormationSearch;
