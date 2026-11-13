import { formatRoundedNumber } from '../utils/displayNumber';

const sortableArmyColumns = [
  { key: 'name', label: 'Naziv vojske' },
  { key: 'stateName', label: 'Drzava' },
  { key: 'points', label: 'Poeni' },
  { key: 'activeSoldiers', label: 'Aktivni vojnici' },
  { key: 'formationSoldiers', label: 'Rez. sastav' },
  { key: 'armoredVehicleCount', label: 'Oklopna' },
  { key: 'artilleryCount', label: 'Artiljerija' },
  { key: 'tankCount', label: 'Tenkovi' },
  { key: 'pvoCount', label: 'PVO' },
  { key: 'helicopterCount', label: 'Helikopteri' },
  { key: 'airplaneCount', label: 'Avioni' }
];

function resolveSortIndicator(sortConfig, columnKey) {
  if (sortConfig.key !== columnKey) {
    return '-';
  }

  return sortConfig.direction === 'asc' ? '^' : 'v';
}

function formatPoints(value) {
  return formatRoundedNumber(value);
}

function SimulationArmiesTable({ armies, sortConfig, onSortChange, onArmySelect }) {
  return (
    <div className="armies-table-wrap">
      <table className="armies-table">
        <thead>
          <tr>
            {sortableArmyColumns.map((column) => (
              <th key={column.key} scope="col">
                <button type="button" className="states-table-sort" onClick={() => onSortChange(column.key)}>
                  <span>{column.label}</span>
                  <span className="sort-arrow" aria-hidden="true">
                    {resolveSortIndicator(sortConfig, column.key)}
                  </span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {armies.length === 0 ? (
            <tr>
              <td colSpan={sortableArmyColumns.length} className="muted-text">
                U ovoj simulaciji trenutno nema kreiranih vojski.
              </td>
            </tr>
          ) : (
            armies.map((army) => (
              <tr key={army.id} className="army-row" onClick={() => onArmySelect(army)}>
                <td>{army.name}</td>
                <td>{army.stateName}</td>
                <td>{formatPoints(army.points)}</td>
                <td title="Vojnik je covjek sa puskom">{(army.activeSoldiers ?? 0).toLocaleString('sr-RS')}</td>
                <td title="Vojnici jedinica u rezervnom sastavu">{(army.formationSoldiers ?? 0).toLocaleString('sr-RS')}</td>
                <td>{(army.armoredVehicleCount ?? 0).toLocaleString('sr-RS')}</td>
                <td>{(army.artilleryCount ?? 0).toLocaleString('sr-RS')}</td>
                <td>{(army.tankCount ?? 0).toLocaleString('sr-RS')}</td>
                <td>{(army.pvoCount ?? 0).toLocaleString('sr-RS')}</td>
                <td>{(army.helicopterCount ?? 0).toLocaleString('sr-RS')}</td>
                <td>{(army.airplaneCount ?? 0).toLocaleString('sr-RS')}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default SimulationArmiesTable;
