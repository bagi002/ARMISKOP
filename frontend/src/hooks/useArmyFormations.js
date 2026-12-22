import { useMemo, useState } from 'react';
import { buildBoardRows, countFilters, filterBoardRows, matchBoardRows, summarizeSelection } from '../utils/armyFormationBoardUi';
import { buildLayout, countFar, listLayoutMembers } from '../utils/armyLayoutUi';
import { createPositions } from '../utils/armyFormationPositionsUi';
import { filterRowsByBranch, listBranchViews } from '../utils/armyTreeUi';
import { resolveMenuStateIds } from '../utils/mapContextMenuUi';
import useArmyMapRecord from './useArmyMapRecord';
import useFormationSelection from './useFormationSelection';
import useMapUnits from './useMapUnits';

const NONE = Object.freeze(new Set());

// Stanje Rasporeda (REQ-SW-1361, REQ-SW-1370, REQ-SW-1375), isto za Stablo, Kartu i Spisak: karta partije, redovi, vid, filteri, zajednički izbor i položaj formacija.
function useArmyFormations({ army, commandCenter, simulationId, canCommand, isMap = false }) {
  const mapState = useArmyMapRecord(simulationId, army);
  const { record } = mapState;
  const mapUnits = useMapUnits({ simulationId, record, canCommand, onUnitsChange: mapState.setUnits });
  const { index } = commandCenter;
  const [filter, setFilter] = useState('all');
  // Kopno i avijacija pokrivaju istu teritoriju, pa Karta počinje od kopnene vojske i pamti svoj vid.
  const [branchByView, setBranchByView] = useState({ map: 'ground', other: 'all' });
  const branch = branchByView[isMap ? 'map' : 'other'];
  const setBranch = (key) => setBranchByView((current) => ({ ...current, [isMap ? 'map' : 'other']: key }));
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState(NONE);
  const positions = useMemo(() => createPositions(record.map), [record.map]);
  const rows = useMemo(() => buildBoardRows(index, positions), [index, positions]);
  const branches = useMemo(() => listBranchViews(rows), [rows]);
  const activeBranch = branches.some(({ key }) => key === branch) ? branch : 'all';
  const branchRows = useMemo(() => filterRowsByBranch(rows, activeBranch), [rows, activeBranch]);
  const layout = useMemo(() => buildLayout(branchRows, listLayoutMembers(branchRows)), [branchRows]);
  const farCount = useMemo(() => countFar(buildLayout(rows, listLayoutMembers(rows))), [rows]);
  const counts = useMemo(() => countFilters(branchRows), [branchRows]);
  const matched = useMemo(() => matchBoardRows(branchRows, { filter, search }), [branchRows, filter, search]);
  const visibleRows = useMemo(() => filterBoardRows(branchRows, { filter, search, collapsed }), [branchRows, filter, search, collapsed]);
  const ownIds = useMemo(() => new Set(rows.map((row) => row.id)), [rows]);
  const visibleIds = useMemo(() => visibleRows.map((row) => row.id), [visibleRows]);
  const selection = useFormationSelection({ commandCenter, mapUnits, visibleIds, ownIds });
  const summary = useMemo(() => summarizeSelection(index, selection.selectedIds, positions), [index, selection.selectedIds, positions]);
  const total = useMemo(() => summarizeSelection(index, rows.filter((row) => row.depth === 0).map((row) => row.id), positions), [index, rows, positions]);
  const stateIds = useMemo(
    () => resolveMenuStateIds({ states: record.states, ownStateIds: army.stateId ? [army.stateId] : [], commandable: mapUnits.commandable }),
    [record.states, army.stateId, mapUnits.commandable]
  );

  const toggleRow = (id) => setCollapsed((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const collapseAll = () => setCollapsed(new Set(rows.filter((row) => row.kind === 'formation' && row.childCount > 0).map((row) => row.id)));
  const expandAll = () => setCollapsed(NONE);
  // Skupljeni preci izabranih redova se šire, da izbor bude vidljiv.
  const reveal = (ids) => setCollapsed((current) => {
    const next = new Set(current);
    ids.forEach((id) => { for (let row = index.groupsById.get(id); row; row = index.groupsById.get(Number(row.parentGroupId))) next.delete(Number(row.parentGroupId)); });
    return next;
  });

  return {
    mapState, mapUnits, positions, index, rows, branchRows, branches, counts, matched, visibleRows, selection, summary, total, layout, farCount, stateIds,
    view: { branch: activeBranch, setBranch, filter, setFilter, search, setSearch, collapsed, toggleRow, collapseAll, expandAll, reveal }
  };
}

export default useArmyFormations;
