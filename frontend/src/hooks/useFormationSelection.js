import { useEffect, useRef } from 'react';
import { ARMY_ROOT_NODE_ID } from '../utils/armyCommandCenterUi';
import { nextSelection } from '../utils/armyFormationBoardUi';

// Izbor redova u spisku formacija (REQ-SW-1361). Izbor drži mapa (useMapUnits), pa su spisak i karta uvijek isti;
// posljednji kliknuti red je i ?node= u adresi, da Šema i Naoružanje otvore istu jedinicu.
function useFormationSelection({ commandCenter, mapUnits, visibleIds, ownIds }) {
  const { selectedNodeId, selectNode } = commandCenter;
  const { selectedIds, select } = mapUnits;
  const anchor = useRef(selectedNodeId === ARMY_ROOT_NODE_ID ? null : Number(selectedNodeId));

  useEffect(() => {
    if (selectedNodeId === ARMY_ROOT_NODE_ID || selectedIds.has(Number(selectedNodeId))) return;
    if (!ownIds.has(Number(selectedNodeId))) return;
    anchor.current = Number(selectedNodeId);
    select([Number(selectedNodeId)]);
    // Adresa mijenja izbor samo kada se sama promijeni (link sa mape, povratak iz Naoružanja).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedNodeId]);

  const apply = (ids, nodeId) => {
    select([...ids]);
    const target = nodeId ?? ARMY_ROOT_NODE_ID;
    if (target !== selectedNodeId) selectNode(target);
  };
  const choose = (rowId, options = {}) => {
    const next = nextSelection(selectedIds, rowId, { ...options, anchorId: anchor.current, visibleIds });
    if (!options.range) anchor.current = rowId;
    apply(next, next.has(rowId) ? rowId : [...next].at(-1));
  };
  const clear = () => {
    anchor.current = null;
    apply(new Set(), null);
  };
  // Klik i okvir na karti: tuđe jedinice se vide, ali ne ulaze u izbor ove vojske.
  const chooseFromMap = (ids, additive = false) => {
    const own = ids.filter((id) => ownIds.has(Number(id))).map(Number);
    if (!own.length) return;
    anchor.current = own.at(-1);
    apply(new Set([...(additive ? selectedIds : []), ...own]), own.at(-1));
  };
  const replace = (ids) => {
    anchor.current = ids.at(-1) ?? null;
    apply(new Set(ids), ids.at(-1));
  };
  return { selectedIds, choose, chooseFromMap, clear, replace };
}

export default useFormationSelection;
