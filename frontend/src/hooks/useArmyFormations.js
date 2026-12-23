import { useMemo, useState } from 'react';
import { buildBoardRows, countFilters, filterBoardRows, matchBoardRows, summarizeSelection } from '../utils/armyFormationBoardUi';
import { buildLayout, countFar, listLayoutMembers } from '../utils/armyLayoutUi';
import { createSort, sortBoardUnits } from '../utils/armyBoardSortUi';
import { listFieldUnits, listOwnCities, planFieldReturn } from '../utils/armyFieldUnitsUi';
import { createPositions } from '../utils/armyFormationPositionsUi';
import { resolveCommandStateId } from '../utils/alliedDeploymentUi';
import { filterRowsByBranch, listBranchViews, resolveMapBranch } from '../utils/armyTreeUi';
import { resolveMenuStateIds } from '../utils/mapContextMenuUi';
import useArmyMapRecord from './useArmyMapRecord';
import useArmyTerritory from './useArmyTerritory';
import useFormationSelection from './useFormationSelection';
import useMapUnits from './useMapUnits';

const NONE = Object.freeze(new Set());

// Stanje Rasporeda (REQ-SW-1361, REQ-SW-1370, REQ-SW-1375), isto za Stablo, Kartu i Spisak: karta partije, redovi, vid, filteri, zajednički
// izbor i položaj formacija. Vid, pretraga, filter i izbor ostaju pri prelasku između prikaza (REQ-SW-1417).
function useArmyFormations({ army, commandCenter, simulationId, canCommand, isMap = false, isList = false, initialSort = null }) {
  const mapState = useArmyMapRecord(simulationId, army);
  const { record } = mapState;
  const mapUnits = useMapUnits({ simulationId, record, canCommand, onUnitsChange: mapState.setUnits });
  const { index } = commandCenter;
  const [filter, setFilter] = useState('all');
  const [branch, setBranch] = useState('all');
  // Kopno i avijacija pokrivaju istu teritoriju, pa Karta nema „Sve“: uz njega pokazuje vid izabrane grupe, inače kopnenu vojsku.
  const [mapBranch, setMapBranch] = useState(null);
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState(NONE);
  const [sort, setSort] = useState(() => createSort(initialSort));
  const positions = useMemo(() => createPositions(record.map), [record.map]);
  const rows = useMemo(() => buildBoardRows(index, positions), [index, positions]);
  const branches = useMemo(() => listBranchViews(rows), [rows]);
  if (isMap ? mapBranch === null && rows.length : mapBranch !== null) setMapBranch(isMap ? resolveMapBranch(rows, mapUnits.selectedIds) : null);
  const wantedBranch = isMap && branch === 'all' ? mapBranch : branch;
  const activeBranch = branches.some(({ key }) => key === wantedBranch) ? wantedBranch : 'all';
  const shownRows = useMemo(() => filterRowsByBranch(rows, activeBranch), [rows, activeBranch]);
  const areaIds = useMemo(() => new Set(shownRows.map((row) => row.id)), [shownRows]);
  const { territory, ...territoryView } = useArmyTerritory({
    record, nodes: mapUnits.nodes, visibleIds: areaIds, positions, isActive: isMap || isList, focusId: mapUnits.selectedIds.size === 1 ? [...mapUnits.selectedIds][0] : null
  });
  const colorById = territory?.colorById;
  const branchRows = useMemo(() => (colorById ? shownRows.map((row) => ({ ...row, color: colorById.get(row.id) })) : shownRows), [shownRows, colorById]);
  const layout = useMemo(() => buildLayout(branchRows, listLayoutMembers(branchRows)), [branchRows]);
  const farCount = useMemo(() => countFar(buildLayout(rows, listLayoutMembers(rows))), [rows]);
  const counts = useMemo(() => countFilters(branchRows), [branchRows]);
  const matched = useMemo(() => matchBoardRows(branchRows, { filter, search }), [branchRows, filter, search]);
  // Poredak važi samo za Spisak: u njemu su jedinice bez formacija, pa i skupljene formacije pokazuju svoje.
  const activeSort = isList ? sort : null;
  const visibleRows = useMemo(
    () => sortBoardUnits(filterBoardRows(branchRows, { filter, search, collapsed: activeSort ? NONE : collapsed }), activeSort),
    [branchRows, filter, search, collapsed, activeSort]
  );
  const ownIds = useMemo(() => new Set(rows.map((row) => row.id)), [rows]);
  const visibleIds = useMemo(() => visibleRows.map((row) => row.id), [visibleRows]);
  const selection = useFormationSelection({ commandCenter, mapUnits, visibleIds, ownIds });
  const summary = useMemo(() => summarizeSelection(index, selection.selectedIds, positions), [index, selection.selectedIds, positions]);
  const total = useMemo(() => summarizeSelection(index, rows.filter((row) => row.depth === 0).map((row) => row.id), positions), [index, rows, positions]);
  const stateIds = useMemo(
    () => resolveMenuStateIds({ states: record.states, ownStateIds: army.stateId ? [army.stateId] : [], commandable: mapUnits.commandable }),
    [record.states, army.stateId, mapUnits.commandable]
  );

  // U miru bataljon na terenu dobija prijedlog grada (REQ-SW-1433); u ratu ga nema.
  const isPeace = army.isAtWar === false;
  const fieldReturn = useMemo(() => {
    if (!isPeace || !record.map) return [];
    const { nodes } = mapUnits;
    return planFieldReturn({ units: listFieldUnits({ rows: branchRows, nodes, cities: record.cities }), nodes, cities: listOwnCities(record, stateIds), stateIds, positions });
  }, [isPeace, record, branchRows, mapUnits.nodes, stateIds, positions]); // eslint-disable-line react-hooks/exhaustive-deps

  // Isto pravilo kao za naređenja izboru: jedinicom kod saveznika komanduje pošiljalac.
  const canMove = (node) => canCommand(resolveCommandStateId(node));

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
    mapState, mapUnits, positions, index, rows, branchRows, branches: isMap ? branches.filter(({ key }) => key !== 'all') : branches, counts, matched, territory, territoryView, visibleRows, selection, summary, isPeace, fieldReturn, canMove, canCommand: Boolean(army.stateId) && canCommand(army.stateId), total, layout, farCount, stateIds,
    view: { branch: activeBranch, setBranch: isMap && branch === 'all' ? setMapBranch : setBranch, filter, setFilter, search, setSearch, collapsed, sort: activeSort, setSort, toggleRow, collapseAll, expandAll, reveal }
  };
}

export default useArmyFormations;
