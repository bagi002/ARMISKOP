import { BOARD_FILTERS } from '../../../utils/armyFormationBoardUi';
import { GameButton, GameTabs } from '../../ui';

const LAYOUTS = Object.freeze([
  { key: 'tree', label: 'Stablo', hint: 'Cijela organizacija vojske: ko kome pripada' },
  { key: 'map', label: 'Karta', hint: 'Gdje je koja formacija i reorganizacija po teritoriji' },
  { key: 'list', label: 'Spisak', hint: 'Iste jedinice u tabeli, sa gradom, udaljenosti i naoružanjem' }
]);
const MODES = Object.freeze([
  { key: 'position', label: 'Položaj', hint: 'Grad svake jedinice i udaljenost od njene formacije' },
  { key: 'supply', label: 'Naoružanje', hint: 'Ima / treba po vrsti naoružanja' }
]);

// Alati iznad Stabla, Karte i Spiska (REQ-SW-1361, REQ-SW-1370, REQ-SW-1375): prikaz, vid vojske, pretraga i filteri su svuda isti.
function FormationToolbar({ formations, layout, onLayoutChange, mode, onModeChange, onCreate, missingNode }) {
  const { branches, counts, view } = formations;
  const filters = BOARD_FILTERS.map(({ key, label }) => ({ key, label, badge: counts[key] }));
  return (
    <div className="ks-formation-tools">
      <GameTabs asFilter label="Prikaz rasporeda" tabs={LAYOUTS} activeKey={layout} onChange={onLayoutChange} />
      {branches.length ? <GameTabs asFilter label="Vid vojske" tabs={branches} activeKey={view.branch} onChange={view.setBranch} /> : null}
      <input type="search" value={view.search} onChange={(event) => view.setSearch(event.target.value)} placeholder="Jedinica ili grad" aria-label="Pretraži jedinice i gradove" />
      <GameTabs asFilter label="Prikaži jedinice" tabs={filters} activeKey={view.filter} onChange={view.setFilter} />
      {layout === 'list' ? <GameTabs asFilter label="Kolone spiska" tabs={MODES} activeKey={mode} onChange={onModeChange} /> : null}
      <GameButton size="small" onClick={onCreate}>+ Nova grupa/jedinica</GameButton>
      {missingNode ? <p role="status">Tražena jedinica više nije dostupna. Prikazana je cijela vojska.</p> : null}
    </div>
  );
}

export default FormationToolbar;
