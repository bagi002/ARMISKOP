import ArmyWeaponStackRow from './ArmyWeaponStackRow';
import { resolveReserveSendState } from '../utils/armyQuickTransferUi';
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
  { key: 'open', label: 'Brzo', isSortable: false }
];

function resolveSortIndicator(sortConfig, columnKey) {
  if (sortConfig.key !== columnKey) return '↕';
  return sortConfig.direction === 'asc' ? '↑' : '↓';
}

// Tabela tipova naoruzanja jedne kategorije; klik na red bira tip za bocni panel akcija (REQ-SW-271),
// a red ima brze akcije i moze se prevuci na stablo (REQ-SW-484).
function ArmyWeaponStackTable({ categoryStacks, groupNameById, hideReadiness = false, isSaving = false, reserveGroupId = null, selectedStackId, sortConfig, stackDrag = null, onSortChange, onSelectStack, onQuickTransfer, onSendToReserve }) {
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
              isSaving={isSaving}
              maxQuantity={maxQuantity}
              reserveState={resolveReserveSendState(stack, reserveGroupId)}
              dragProps={stackDrag ? stackDrag.getRowDragProps(stack) : {}}
              onSelect={() => onSelectStack(stack)}
              onQuickTransfer={() => onQuickTransfer(stack)}
              onSendToReserve={() => onSendToReserve(stack)}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ArmyWeaponStackTable;
