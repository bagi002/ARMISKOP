import { BOARD_FILTERS } from '../../../utils/armyFormationBoardUi';
import { GameButton, GameTabs } from '../../ui';

const MODES = Object.freeze([
  { key: 'position', label: 'Položaj', hint: 'Grad svake jedinice i udaljenost od njene formacije' },
  { key: 'supply', label: 'Naoružanje', hint: 'Ima / treba po vrsti naoružanja' }
]);

// Alati iznad spiska (REQ-SW-1361): pretraga, filteri sa brojem jedinica i izbor kolona.
function FormationToolbar({ formations, mode, onModeChange, onCreate, missingNode, children }) {
  const { counts, view } = formations;
  const filters = BOARD_FILTERS.map(({ key, label }) => ({ key, label, badge: counts[key] }));
  return (
    <div className="ks-army-node-bar ks-formation-tools">
      {children}
      <input type="search" value={view.search} onChange={(event) => view.setSearch(event.target.value)} placeholder="Jedinica ili grad" aria-label="Pretraži jedinice i gradove" />
      <GameTabs asFilter label="Prikaži jedinice" tabs={filters} activeKey={view.filter} onChange={view.setFilter} />
      <GameTabs asFilter label="Kolone spiska" tabs={MODES} activeKey={mode} onChange={onModeChange} />
      <GameButton size="small" onClick={onCreate}>+ Nova grupa/jedinica</GameButton>
      {missingNode ? <p role="status">Tražena jedinica više nije dostupna. Prikazana je cijela vojska.</p> : null}
    </div>
  );
}

export default FormationToolbar;
