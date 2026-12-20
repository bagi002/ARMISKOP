import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useMultiplayer } from '../context/MultiplayerContext';
import { readDirectoryOrder, updateDirectoryOrder } from '../utils/atlasDirectoryUi';
import { initialStatesSortConfig } from '../utils/simulationStatesUi';
import { sortRows } from '../utils/uiKit';
import { countConfederationMembers, describeStateMeta } from '../utils/stateNameMetaUi';
import { DataTable } from './ui';
import { formatRoundedCurrency, formatRoundedNumber } from '../utils/displayNumber';

function formatBudget(value) {
  return formatRoundedCurrency(value);
}

function formatTerritory(value) {
  return `${Number(value ?? 0).toLocaleString('sr-RS')} km^2`;
}

function formatPoints(value) {
  return formatRoundedNumber(value);
}

// Pored imena nema oznaka (REQ-SW-1317, Issue #749): pripadnost konfederaciji i ko vodi državu su prigušen red ispod
// imena, a pristup tuđoj državi pokazuje panel detalja.
function StateNameCell({ state, memberCount, href }) {
  const { usesSeats, canUseGmTools, isAiState, stateOwner, player } = useMultiplayer();
  const owner = usesSeats ? stateOwner?.(state.id) ?? null : null;
  const isMine = Boolean(owner && player && owner.id === player.id);
  const isAi = canUseGmTools && (Boolean(state.aiGoverned) || Boolean(usesSeats && isAiState?.(state.id)));
  const meta = describeStateMeta(state, { memberCount, isMine, owner: isMine ? null : owner, isAi });

  return (
    <div className="state-name-cell">
      <div className="state-name-main">
        <Link to={href} onClick={(event) => event.stopPropagation()}>{state.name}</Link>
      </div>
      {meta ? <small className="state-name-meta">{meta}</small> : null}
    </div>
  );
}

function countColumn(key, label) {
  return { key, label, sortable: true, render: (state) => state[key] ?? 0 };
}

function buildColumns(memberCounts, detailPath) {
  return [
    { key: 'name', label: 'Naziv', sortable: true, longText: true, rowHeader: true, render: (state) => <StateNameCell state={state} href={detailPath(state)} memberCount={memberCounts.get(String(state.id)) ?? 0} /> },
    { key: 'startingBudgetEur', label: 'Budžet', sortable: true, render: (state) => formatBudget(state.startingBudgetEur) },
    { key: 'territoryKm2', label: 'Teritorija', sortable: true, render: (state) => formatTerritory(state.territoryKm2) },
    { key: 'population', label: 'Stanovništvo', sortable: true, render: (state) => formatRoundedNumber(state.population ?? 0) },
    { key: 'points', label: 'Poeni', sortable: true, render: (state) => formatPoints(state.points) },
    { key: 'activeSoldierCount', label: 'Aktivni vojnici', sortable: true, render: (state) => formatRoundedNumber(state.activeSoldierCount ?? 0) },
    { key: 'formationSoldierCount', label: 'Rez. sastav', sortable: true, render: (state) => formatRoundedNumber(state.formationSoldierCount ?? 0) },
    countColumn('armoredVehicleCount', 'Oklopna'),
    countColumn('artilleryCount', 'Artiljerija'),
    countColumn('tankCount', 'Tenkovi'),
    countColumn('pvoCount', 'PVO'),
    countColumn('helicopterCount', 'Helikopteri'),
    countColumn('airplaneCount', 'Avioni')
  ];
}

function sortStateDirectoryRows(states, params) {
  const columns = buildColumns();
  return sortRows(states, columns, readDirectoryOrder(params, columns, initialStatesSortConfig));
}

const rowProps = () => ({ title: 'Otvori stranicu države' });

function SimulationStatesTable({ states, allStates, searchParams, setSearchParams, detailPath, onStateOpen, desk = false, selectedId, emptyAction }) {
  const memberCounts = useMemo(() => countConfederationMembers(allStates), [allStates]);
  const columns = buildColumns(memberCounts, detailPath);
  const sort = readDirectoryOrder(searchParams, columns, initialStatesSortConfig);

  return (
    <DataTable
      className="states-table"
      wrapClassName="states-table-wrap"
      label="Države u simulaciji"
      columns={columns}
      rows={sortRows(states, columns, sort)}
      sort={sort}
      onSortChange={(key) => setSearchParams((current) => updateDirectoryOrder(current, sort, key), { replace: true })}
      onSelect={onStateOpen}
      rowClassName={() => 'state-row'}
      rowProps={desk ? (state) => ({ 'data-world-entry': state.id }) : rowProps}
      stickyHeader={desk} selectedKey={selectedId} emptyAction={emptyAction}
      emptyTitle="Nema država"
      emptyMessage={allStates.length ? 'Nijedna država ne odgovara pretrazi.' : 'Partija još nema država.'}
    />
  );
}

export { sortStateDirectoryRows };
export default SimulationStatesTable;
