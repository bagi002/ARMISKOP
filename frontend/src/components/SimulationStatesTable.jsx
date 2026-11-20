import { useMemo } from 'react';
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

const sortableColumns = [
  { key: 'name', label: 'Naziv' },
  { key: 'startingBudgetEur', label: 'Budzet' },
  { key: 'territoryKm2', label: 'Teritorija' },
  { key: 'population', label: 'Stanovnistvo' },
  { key: 'points', label: 'Poeni' },
  { key: 'activeSoldierCount', label: 'Aktivni vojnici' },
  { key: 'formationSoldierCount', label: 'Rez. sastav' },
  { key: 'armoredVehicleCount', label: 'Oklopna' },
  { key: 'artilleryCount', label: 'Artiljerija' },
  { key: 'tankCount', label: 'Tenkovi' },
  { key: 'pvoCount', label: 'PVO' },
  { key: 'helicopterCount', label: 'Helikopteri' },
  { key: 'airplaneCount', label: 'Avioni' }
];

function renderSortArrow(columnKey, sortConfig) {
  if (sortConfig.key !== columnKey) {
    return <span className="sort-arrow">-</span>;
  }

  return <span className="sort-arrow">{sortConfig.direction === 'asc' ? '▲' : '▼'}</span>;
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

// Klik na red otvara stranicu drzave (onStateOpen).
function SimulationStatesTable({ states, sortConfig, onSortChange, onStateOpen }) {
  const confederationTagStyles = useMemo(() => buildConfederationTagStyleMap(states), [states]);

  return (
    <div className="states-table-wrap">
      <table className="states-table">
        <thead>
          <tr>
            {sortableColumns.map((column) => (
              <th key={column.key} scope="col">
                <button type="button" className="states-table-sort" onClick={() => onSortChange(column.key)}>
                  <span>{column.label}</span>
                  {renderSortArrow(column.key, sortConfig)}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {states.length > 0 ? (
            states.map((state) => {
              const confederationTagStyle = resolveConfederationTagStyle(state, confederationTagStyles);

              return (
                <tr key={state.id} className="state-row" onClick={() => onStateOpen(state)} title="Otvori stranicu drzave">
                  <td>
                    <div className="state-name-cell">
                      <div className="state-name-main">
                        <strong>{state.name}</strong>
                        {state.aiGoverned ? (
                          <span
                            className="state-badge ai-governed"
                            title="AI premijer i ministri: sve opcije upravljanja ukljucene"
                          >
                            AI
                          </span>
                        ) : null}
                        {state.isConfederation ? (
                          <span className="state-badge confederation-affiliation" style={confederationTagStyle ?? undefined}>
                            Konfederacija
                          </span>
                        ) : null}
                        {!state.isConfederation && state.confederationId ? (
                          <span className="state-badge confederation-affiliation" style={confederationTagStyle ?? undefined}>
                            {state.confederationName ?? 'Konfederacija'}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td>{formatBudget(state.startingBudgetEur)}</td>
                  <td>{formatTerritory(state.territoryKm2)}</td>
                  <td>{formatRoundedNumber(state.population ?? 0)}</td>
                  <td>{formatPoints(state.points)}</td>
                  <td>{formatRoundedNumber(state.activeSoldierCount ?? 0)}</td>
                  <td>{formatRoundedNumber(state.formationSoldierCount ?? 0)}</td>
                  <td>{state.armoredVehicleCount ?? 0}</td>
                  <td>{state.artilleryCount ?? 0}</td>
                  <td>{state.tankCount ?? 0}</td>
                  <td>{state.pvoCount ?? 0}</td>
                  <td>{state.helicopterCount ?? 0}</td>
                  <td>{state.airplaneCount ?? 0}</td>
                </tr>
              );
            })
          ) : (
            <tr>
              <td colSpan={sortableColumns.length}>Nema unetih drzava u simulaciji.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default SimulationStatesTable;
