import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useMultiplayer } from '../context/MultiplayerContext';
import { readDirectoryOrder, updateDirectoryOrder } from '../utils/atlasDirectoryUi';
import { initialStatesSortConfig } from '../utils/simulationStatesUi';
import { sortRows } from '../utils/uiKit';
import StateOwnerChip from './StateOwnerChip';
import { Chip, DataTable } from './ui';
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

function resolveConfederationKey(state) {
  if (state.isConfederation) {
    return state.id;
  }

  if (state.confederationId) {
    return state.confederationId;
  }

  return null;
}

function createConfederationTagStyle(hue) {
  return {
    '--state-badge-border': `hsl(${hue} 70% 55%)`,
    '--state-badge-bg': `hsl(${hue} 66% 42% / 0.24)`,
    '--state-badge-text': `hsl(${hue} 90% 85%)`
  };
}

function buildConfederationTagStyleMap(states) {
  const uniqueKeys = Array.from(
    new Set(
      states
        .map((state) => resolveConfederationKey(state))
        .filter((value) => value !== null && value !== undefined && value !== '')
        .map((value) => String(value))
    )
  ).sort((left, right) => left.localeCompare(right, 'sr', { numeric: true, sensitivity: 'base' }));

  const stylesByKey = new Map();
  uniqueKeys.forEach((key, index) => {
    const hue = (220 + index * 137) % 360;
    stylesByKey.set(key, createConfederationTagStyle(hue));
  });

  return stylesByKey;
}

function resolveConfederationTagStyle(state, confederationTagStyles) {
  const key = resolveConfederationKey(state);
  if (key === null || key === undefined || key === '') {
    return null;
  }

  return confederationTagStyles.get(String(key)) ?? null;
}

function StateNameCell({ state, confederationTagStyles, href }) {
  const { usesSeats, ownsState, isMemberOfConfederation, canUseGmTools } = useMultiplayer();
  const access = usesSeats && !canUseGmTools && !ownsState(state.id)
    ? (isMemberOfConfederation?.(state.id) ? 'Samo pregled' : 'Diplomatski pregled')
    : null;
  const tagStyle = resolveConfederationTagStyle(state, confederationTagStyles) ?? undefined;

  return (
    <div className="state-name-cell">
      <div className="state-name-main">
        <Link to={href} onClick={(event) => event.stopPropagation()}>{state.name}</Link>
        <StateOwnerChip stateId={state.id} />
        {access ? <Chip>{access}</Chip> : null}
        {state.aiGoverned && canUseGmTools ? (
          <span className="state-badge ai-governed" title="AI premijer i ministri: sve opcije upravljanja uključene">
            AI
          </span>
        ) : null}
        {state.isConfederation ? (
          <span className="state-badge confederation-affiliation" style={tagStyle}>Konfederacija</span>
        ) : null}
        {!state.isConfederation && state.confederationId ? (
          <span className="state-badge confederation-affiliation" style={tagStyle}>{state.confederationName ?? 'Konfederacija'}</span>
        ) : null}
      </div>
    </div>
  );
}

function countColumn(key, label) {
  return { key, label, sortable: true, render: (state) => state[key] ?? 0 };
}

function buildColumns(confederationTagStyles, detailPath) {
  return [
    { key: 'name', label: 'Naziv', sortable: true, longText: true, rowHeader: true, render: (state) => <StateNameCell state={state} href={detailPath(state)} confederationTagStyles={confederationTagStyles} /> },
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
  const confederationTagStyles = useMemo(() => buildConfederationTagStyleMap(allStates), [allStates]);
  const columns = buildColumns(confederationTagStyles, detailPath);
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
