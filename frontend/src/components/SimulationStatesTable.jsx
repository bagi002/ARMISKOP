function formatBudget(value) {
  return `${Number(value ?? 0).toLocaleString('sr-RS')} EUR`;
}

function formatTerritory(value) {
  return `${Number(value ?? 0).toLocaleString('sr-RS')} km^2`;
}

function formatPoints(value) {
  return Number(value ?? 0).toLocaleString('sr-RS');
}

const sortableColumns = [
  { key: 'name', label: 'Naziv' },
  { key: 'startingBudgetEur', label: 'Budzet' },
  { key: 'territoryKm2', label: 'Teritorija' },
  { key: 'points', label: 'Poeni' },
  { key: 'armoredVehicleCount', label: 'Oklopna' },
  { key: 'artilleryCount', label: 'Artiljerija' },
  { key: 'tankCount', label: 'Tenkovi' },
  { key: 'pvoCount', label: 'PVO' },
  { key: 'helicopterCount', label: 'Helikopteri' },
  { key: 'airplaneCount', label: 'Avioni' },
  { key: 'allianceLabel', label: 'Savez' }
];

function renderSortArrow(columnKey, sortConfig) {
  if (sortConfig.key !== columnKey) {
    return <span className="sort-arrow">-</span>;
  }

  return <span className="sort-arrow">{sortConfig.direction === 'asc' ? '▲' : '▼'}</span>;
}

function SimulationStatesTable({ states, sortConfig, onSortChange, onStateSelect }) {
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
            states.map((state) => (
              <tr
                key={state.id}
                className={`state-row ${state.isConfederation ? 'confederation-row' : ''} ${
                  state.confederationId ? 'member-state-row' : ''
                }`}
                onClick={() => onStateSelect(state)}
              >
                <td>
                  <div className="state-name-cell">
                    <strong>{state.name}</strong>
                    {state.isConfederation ? <span className="state-badge confederation">Konfederacija</span> : null}
                    {!state.isConfederation && state.confederationId ? (
                      <span className="state-badge member">Clanica</span>
                    ) : null}
                  </div>
                </td>
                <td>{formatBudget(state.startingBudgetEur)}</td>
                <td>{formatTerritory(state.territoryKm2)}</td>
                <td>{formatPoints(state.points)}</td>
                <td>{state.armoredVehicleCount ?? 0}</td>
                <td>{state.artilleryCount ?? 0}</td>
                <td>{state.tankCount ?? 0}</td>
                <td>{state.pvoCount ?? 0}</td>
                <td>{state.helicopterCount ?? 0}</td>
                <td>{state.airplaneCount ?? 0}</td>
                <td>{state.allianceLabel ?? '-'}</td>
              </tr>
            ))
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
