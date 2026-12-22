import { useMemo, useState } from 'react';
import { buildBoardRows, countFilters, filterBoardRows, summarizeSelection } from '../utils/armyFormationBoardUi';
import { createPositions } from '../utils/armyFormationPositionsUi';
import { resolveMenuStateIds } from '../utils/mapContextMenuUi';
import useArmyMapRecord from './useArmyMapRecord';
import useFormationSelection from './useFormationSelection';
import useMapUnits from './useMapUnits';
import useRegroupProposal from './useRegroupProposal';

const NONE = Object.freeze(new Set());

// Stanje površine „Formacije“ (REQ-SW-1361): karta partije, redovi spiska, filteri, zajednički izbor i prostorni prijedlog.
function useArmyFormations({ army, commandCenter, simulationId, canCommand }) {
  const mapState = useArmyMapRecord(simulationId, army);
  const { record } = mapState;
  const mapUnits = useMapUnits({ simulationId, record, canCommand, onUnitsChange: mapState.setUnits });
  const { index } = commandCenter;
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState(NONE);
  const positions = useMemo(() => createPositions(record.map), [record.map]);
  const rows = useMemo(() => buildBoardRows(index, positions), [index, positions]);
  const counts = useMemo(() => countFilters(rows), [rows]);
  const visibleRows = useMemo(() => filterBoardRows(rows, { filter, search, collapsed }), [rows, filter, search, collapsed]);
  const ownIds = useMemo(() => new Set(rows.map((row) => row.id)), [rows]);
  const visibleIds = useMemo(() => visibleRows.map((row) => row.id), [visibleRows]);
  const selection = useFormationSelection({ commandCenter, mapUnits, visibleIds, ownIds });
  const summary = useMemo(() => summarizeSelection(index, selection.selectedIds, positions), [index, selection.selectedIds, positions]);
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

  return {
    mapState, mapUnits, positions, index, rows, counts, visibleRows, selection, summary, proposal, stateIds,
    view: { filter, setFilter, search, setSearch, collapsed, toggleRow, collapseAll, expandAll }
  };
}

export default useArmyFormations;
