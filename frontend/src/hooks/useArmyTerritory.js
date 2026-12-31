import { useMemo, useState } from 'react';
import { applyBattleProgress } from '../utils/mapEngine';
import { AREA_LEVELS, applyLayoutToNodes, buildTerritoryBase, describeTerritory, listRankPeers, resolveSelectionDomain } from '../utils/armyTerritoryUi';
import { cellsByOwner } from '../utils/armyBorderPlanUi';
import { buildOwnerGeometry } from '../utils/mapRenderGeometry';

const LEVEL_KEY = 'armiskop.armyMap.areaLevel';

function readLevel() {
  try { return Number(globalThis.localStorage?.getItem(LEVEL_KEY)) || AREA_LEVELS[0].key; } catch (_error) { return AREA_LEVELS[0].key; }
}

const toPath = (path) => (path && typeof Path2D !== 'undefined' ? new Path2D(path) : null);

// Linije svih prostora jednog prikaza grade se zajedno, pa susjedi dijele istu granicu, a natpis stoji u najširem dijelu.
function drawTerritory({ grid, territory }) {
  const { ownerByCell, focus, areas } = territory;
  const cells = [...ownerByCell.keys()];
  const { paths, labels } = buildOwnerGeometry(grid, cells, cells.map((cell) => ownerByCell.get(cell) ?? null), { smoothing: 1 });
  const inFocus = new Set(focus?.cells ?? []);
  const outline = focus ? buildOwnerGeometry(grid, cells, cells.map((cell) => (inFocus.has(cell) ? focus.id : null)), { smoothing: 1 }) : null;
  return {
    ...territory,
    areas: areas.map((area) => ({ ...area, path: paths[area.id], path2d: toPath(paths[area.id]), label: labels[area.id] })),
    focus: focus?.cells.length ? { ...focus, path: outline.paths[focus.id], path2d: toPath(outline.paths[focus.id]), label: outline.labels[focus.id] } : null
  };
}

// Prostor formacija na karti vojske (REQ-SW-1432). Zone se računaju kada se jedinice ili teritorija promijene, a izbor nivoa,
// roda i formacije samo slaže već izračunate zone. drawPreview crta iste prostore za raspored poslije reorganizacije.
function useArmyTerritory({ record, nodes, visibleIds, selectedIds, positions, isActive }) {
  const { map, battles, states } = record;
  const focusId = selectedIds.size === 1 ? [...selectedIds][0] : null;
  const [level, setLevel] = useState(readLevel);
  const [domain, setDomain] = useState(null);
  const [lastSelection, setLastSelection] = useState(null);
  const holderKeys = useMemo(() => (map && isActive ? applyBattleProgress(map, battles).map(String) : null), [map, battles, isActive]);
  const base = useMemo(() => (holderKeys ? buildTerritoryBase({ map, holderKeys, nodes, states, visibleIds }) : null), [map, holderKeys, nodes, states, visibleIds]);
  // Izbor avijacije ili PVO, formacije ili jedinice (REQ-SW-1497), prikazuje njen rod; poslije toga igrač može izabrati drugi.
  if (base && selectedIds !== lastSelection) {
    setLastSelection(selectedIds);
    setDomain(resolveSelectionDomain(base, selectedIds) ?? domain);
  }
  const draw = (source, focus) => drawTerritory({ grid: source.grid, territory: describeTerritory(source, { level, domain, focusId: focus }) });
  const territory = useMemo(() => (base ? draw(base, focusId) : null), [base, level, domain, focusId]); // eslint-disable-line react-hooks/exhaustive-deps
  const chooseLevel = (key) => {
    setLevel(key);
    try { globalThis.localStorage?.setItem(LEVEL_KEY, String(key)); } catch (_error) { /* izbor važi do osvježavanja */ }
  };
  const drawPreview = (layout) => {
    const planned = base && buildTerritoryBase({ map, holderKeys, nodes: applyLayoutToNodes(nodes, layout, positions, map), states, visibleIds });
    return planned ? { ...draw({ ...planned, colorById: base.colorById }, null) } : null;
  };
  // Iste formacije sa drugim granicama (REQ-SW-1434): ownerByCell je podjela koju igrač upravo pravi.
  const drawOwners = (ownerByCell) => {
    const cells = cellsByOwner(ownerByCell);
    const areas = territory.areas.map((area) => ({ ...area, cells: cells.get(area.id) ?? [] }));
    const focus = territory.focus && { ...territory.focus, cells: areas.filter((area) => area.isFocused).flatMap((area) => area.cells) };
    return drawTerritory({ grid: base.grid, territory: { ...territory, areas, focus, ownerByCell } });
  };
  // Ko bi šta držao kada bi jedinice bile na drugim mjestima, u sadašnjem prikazu.
  const predictOwners = (movedNodes) => describeTerritory(buildTerritoryBase({ map, holderKeys, nodes: movedNodes, states, visibleIds }), { level, domain, focusId }).ownerByCell;
  const peersOf = (id) => (base ? listRankPeers(base, id) : []);
  return { territory, peersOf, setLevel: chooseLevel, setDomain, drawPreview, drawOwners, predictOwners };
}

export default useArmyTerritory;
