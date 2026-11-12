import ArmyWeaponStackRow from './ArmyWeaponStackRow';
import { resolveMaxStackQuantity } from '../utils/armyWeaponStackPresentationUi';

const stackColumns = [
  { key: 'name', label: 'Naoruzanje' },
  { key: 'location', label: 'Lokacija', isSortable: false },
  { key: 'quantity', label: 'Kolicina', isNumeric: true },
  { key: 'attack', label: 'ATK', isNumeric: true },
  { key: 'defense', label: 'DEF', isNumeric: true },
  { key: 'health', label: 'HELTH', isNumeric: true },
  { key: 'unitPoints', label: 'Poeni / kom', isNumeric: true },
  { key: 'totalPoints', label: 'Ukupno poena', isNumeric: true },
  { key: 'purchaseYear', label: 'Godina', isNumeric: true },
  { key: 'conditionPercent', label: 'Stanje', isNumeric: true },
  { key: 'open', label: '', isSortable: false }
];

function resolveSortIndicator(sortConfig, columnKey) {
  if (sortConfig.key !== columnKey) return '↕';
  return sortConfig.direction === 'asc' ? '↑' : '↓';
}

// Tabela tipova naoruzanja jedne kategorije; klik na red bira tip za bocni panel akcija (REQ-SW-271).
function ArmyWeaponStackTable({ categoryStacks, groupNameById, hideReadiness = false, selectedStackId, sortConfig, onSortChange, onSelectStack }) {
  const maxQuantity = resolveMaxStackQuantity(categoryStacks);

  return (
    <div className="armies-table-wrap armyv3-stack-table-wrap">
      <table className="armies-table armyv3-stack-table">
        <thead>
          <tr>
            {stackColumns.map((column) => (
              <th key={column.key} scope="col" className={column.isNumeric ? 'is-numeric' : ''}>
                {column.isSortable === false ? (
                  <span>{column.label}</span>
                ) : (
                  <button type="button" className="states-table-sort" onClick={() => onSortChange(column.key)}>
                    <span>{column.label}</span>
                    <span className="sort-arrow" aria-hidden="true">{resolveSortIndicator(sortConfig, column.key)}</span>
                  </button>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {categoryStacks.map((stack) => (
            <ArmyWeaponStackRow
              key={stack.id}
              stack={stack}
              groupNameById={groupNameById}
              hideReadiness={hideReadiness}
              isSelected={stack.id === selectedStackId}
              maxQuantity={maxQuantity}
              onSelect={() => onSelectStack(stack)}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ArmyWeaponStackTable;
