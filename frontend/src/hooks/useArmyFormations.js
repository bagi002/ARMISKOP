import { useMemo, useState } from 'react';
import { buildBoardRows, countFilters, filterBoardRows, matchBoardRows, summarizeSelection } from '../utils/armyFormationBoardUi';
import { createPositions } from '../utils/armyFormationPositionsUi';
import { filterRowsByBranch, listBranchViews } from '../utils/armyTreeUi';
import { resolveMenuStateIds } from '../utils/mapContextMenuUi';
import useArmyMapRecord from './useArmyMapRecord';
import useFormationSelection from './useFormationSelection';
import useMapUnits from './useMapUnits';
import useRegroupProposal from './useRegroupProposal';

const NONE = Object.freeze(new Set());

// Stanje Rasporeda (REQ-SW-1361, REQ-SW-1370), isto za Stablo i Spisak: karta partije, redovi, vid, filteri, zajednički izbor i prostorni prijedlog.
function useArmyFormations({ army, commandCenter, simulationId, canCommand }) {
  const mapState = useArmyMapRecord(simulationId, army);
  const { record } = mapState;
  const mapUnits = useMapUnits({ simulationId, record, canCommand, onUnitsChange: mapState.setUnits });
  const { index } = commandCenter;
  const [filter, setFilter] = useState('all');
  const [branch, setBranch] = useState('all');
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState(NONE);
  const positions = useMemo(() => createPositions(record.map), [record.map]);
  const rows = useMemo(() => buildBoardRows(index, positions), [index, positions]);
  const branches = useMemo(() => listBranchViews(rows), [rows]);
  const activeBranch = branches.some(({ key }) => key === branch) ? branch : 'all';
  const branchRows = useMemo(() => filterRowsByBranch(rows, activeBranch), [rows, activeBranch]);
  const counts = useMemo(() => countFilters(branchRows), [branchRows]);
  const matched = useMemo(() => matchBoardRows(branchRows, { filter, search }), [branchRows, filter, search]);
  const visibleRows = useMemo(() => filterBoardRows(branchRows, { filter, search, collapsed }), [branchRows, filter, search, collapsed]);
  const ownIds = useMemo(() => new Set(rows.map((row) => row.id)), [rows]);
  const visibleIds = useMemo(() => visibleRows.map((row) => row.id), [visibleRows]);
  const selection = useFormationSelection({ commandCenter, mapUnits, visibleIds, ownIds });
  const summary = useMemo(() => summarizeSelection(index, selection.selectedIds, positions), [index, selection.selectedIds, positions]);
  const total = useMemo(() => summarizeSelection(index, rows.filter((row) => row.depth === 0).map((row) => row.id), positions), [index, rows, positions]);
  const proposal = useRegroupProposal(index, positions);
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
    mapState, mapUnits, positions, index, rows, branchRows, branches, counts, matched, visibleRows, selection, summary, total, proposal, stateIds,
    view: { branch: activeBranch, setBranch, filter, setFilter, search, setSearch, collapsed, toggleRow, collapseAll, expandAll, reveal }
  };
}

export default useArmyFormations;
