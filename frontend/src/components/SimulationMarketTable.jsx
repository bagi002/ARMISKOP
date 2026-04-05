import { formatMarketListedDate } from '../utils/simulationMarketUi';
import { formatRoundedNumber } from '../utils/displayNumber';

const marketColumns = [
  { key: 'name', label: 'Naziv' },
  { key: 'category', label: 'Kategorija' },
  { key: 'attack', label: 'ATK' },
  { key: 'defense', label: 'DEF' },
  { key: 'health', label: 'HELTH' },
  { key: 'price', label: 'CENA (EUR)' },
  { key: 'soldCopies', label: 'Prodati primerci' },
  { key: 'listedAt', label: 'Datum postavljanja' }
];

function resolveSortIndicator(sortConfig, columnKey) {
  if (sortConfig.key !== columnKey) {
    return '↕';
  }

  return sortConfig.direction === 'asc' ? '↑' : '↓';
}

function SimulationMarketTable({ weapons, sortConfig, onSortChange }) {
  return (
    <div className="market-table-wrap">
      <table className="market-table">
        <thead>
          <tr>
            {marketColumns.map((column) => (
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
          {weapons.length === 0 ? (
            <tr>
              <td colSpan={marketColumns.length} className="muted-text">
                Trenutno nema naoruzanja na vojnom marketu.
              </td>
            </tr>
          ) : (
            weapons.map((weapon) => (
              <tr key={weapon.id}>
                <td>{weapon.name}</td>
                <td>{weapon.categoryLabel}</td>
                <td>{formatRoundedNumber(weapon.attack)}</td>
                <td>{formatRoundedNumber(weapon.defense)}</td>
                <td>{formatRoundedNumber(weapon.health)}</td>
                <td>{formatRoundedNumber(weapon.price)}</td>
                <td>{(weapon.soldCopies ?? 0).toLocaleString('sr-RS')}</td>
                <td>{formatMarketListedDate(weapon.listedAt)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export default SimulationMarketTable;
