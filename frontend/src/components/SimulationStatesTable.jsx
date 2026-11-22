import { useMemo } from 'react';
import StateOwnerChip from './StateOwnerChip';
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

function StateNameCell({ state, confederationTagStyles }) {
  const tagStyle = resolveConfederationTagStyle(state, confederationTagStyles) ?? undefined;

  return (
    <div className="state-name-cell">
      <div className="state-name-main">
        <strong>{state.name}</strong>
        <StateOwnerChip stateId={state.id} />
        {state.aiGoverned ? (
          <span className="state-badge ai-governed" title="AI premijer i ministri: sve opcije upravljanja ukljucene">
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

function buildColumns(confederationTagStyles) {
  return [
    { key: 'name', label: 'Naziv', sortable: true, render: (state) => <StateNameCell state={state} confederationTagStyles={confederationTagStyles} /> },
    { key: 'startingBudgetEur', label: 'Budzet', sortable: true, render: (state) => formatBudget(state.startingBudgetEur) },
    { key: 'territoryKm2', label: 'Teritorija', sortable: true, render: (state) => formatTerritory(state.territoryKm2) },
    { key: 'population', label: 'Stanovnistvo', sortable: true, render: (state) => formatRoundedNumber(state.population ?? 0) },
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

const rowProps = () => ({ title: 'Otvori stranicu drzave' });

// Klik na red otvara stranicu drzave (onStateOpen); redove sortira roditelj (sortConfig + onSortChange).
function SimulationStatesTable({ states, sortConfig, onSortChange, onStateOpen }) {
  const confederationTagStyles = useMemo(() => buildConfederationTagStyleMap(states), [states]);
  const columns = useMemo(() => buildColumns(confederationTagStyles), [confederationTagStyles]);

  return (
    <DataTable
      className="states-table"
      wrapClassName="states-table-wrap"
      label="Drzave u simulaciji"
      columns={columns}
      rows={states}
      sort={sortConfig}
      onSortChange={onSortChange}
      onSelect={onStateOpen}
      rowClassName={() => 'state-row'}
      rowProps={rowProps}
      emptyTitle="Nema drzava"
      emptyMessage="Nema unetih drzava u simulaciji."
    />
  );
}

export default SimulationStatesTable;
