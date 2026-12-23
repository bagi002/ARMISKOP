import { filterNodesByBranch } from '../utils/mapBranchFilterUi';

// Sloj jedinica na mapi: „Jedinice“ pali i gasi sve, a vid bira koje se vide (REQ-SW-1418).
// Šta se sakrije više nije izabrano, a započeto naređenje bez izbora se prekida.
function useMapUnitLayer({ view, mapUnits, closeMenu }) {
  const { areUnitsVisible, setUnitsVisible, unitBranch, setUnitBranch } = view;
  const toggleUnits = () => {
    if (areUnitsVisible) {
      closeMenu();
      mapUnits.cancelPending();
      mapUnits.clearSelection();
    }
    setUnitsVisible(!areUnitsVisible);
  };
  const changeBranch = (branch) => {
    if (branch === unitBranch) return;
    const shown = new Set(filterNodesByBranch(mapUnits.allNodes, branch).map((node) => node.id));
    const kept = [...mapUnits.selectedIds].filter((id) => shown.has(id));
    closeMenu();
    if (!kept.length) mapUnits.cancelPending();
    mapUnits.select(kept);
    setUnitBranch(branch);
  };
  return { toggleUnits, changeBranch };
}

export default useMapUnitLayer;
