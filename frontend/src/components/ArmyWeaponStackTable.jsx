import { useMemo } from 'react';
import { DataTable } from './ui';
import { buildStackColumns, SUMMARY_COLUMNS } from './ArmyWeaponStackColumns';
import { resolveMaxStackQuantity } from '../utils/armyWeaponStackPresentationUi';
import { resolveReadinessBadge, resolveTransferBlockReason } from '../utils/armyReadinessUi';

function resolveRowClass(stack) {
  const isActive = (stack.readiness ?? 'active') === 'active';
  return `armyv3-stack-row is-clickable${isActive ? '' : ' is-not-active'}`;
}

// Tabela tipova naoruzanja jedne kategorije; klik na red bira tip za bocni panel akcija (REQ-SW-271),
// a red ima brze akcije i moze se prevuci na stablo (REQ-SW-484). Sortiranje radi roditelj (sortConfig).
function ArmyWeaponStackTable({ compact, categoryStacks, groupNameById, hideReadiness = false, isSaving = false, deadEndIds = null, reserveGroupId = null, selectedStackId, sortConfig, stackDrag = null, onSortChange, onSelectStack, stackActions }) {
  const maxQuantity = resolveMaxStackQuantity(categoryStacks);
  const columns = useMemo(() => {
    const all = buildStackColumns({ deadEndIds, groupNameById, hideReadiness, isSaving, maxQuantity, reserveGroupId, stackActions });
    return compact ? all.filter(({ key }) => SUMMARY_COLUMNS.has(key)) : all;
  }, [compact, deadEndIds, groupNameById, hideReadiness, isSaving, maxQuantity, reserveGroupId, stackActions]);

  const resolveRowProps = (stack) => {
    const isActive = (stack.readiness ?? 'active') === 'active';
    const title = isActive
      ? 'Klikni za detalje i akcije · prevuci na jedinicu u stablu za premještanje'
      : `${resolveReadinessBadge(stack).label} · klikni za detalje i akcije`;
    const dragProps = stackDrag && !resolveTransferBlockReason(stack) ? stackDrag.getRowDragProps(stack) : {};
    return { title, ...dragProps };
  };

  return (
    <DataTable
      className={`armies-table armyv3-stack-table${compact ? ' is-compact' : ''}`}
      wrapClassName="armies-table-wrap armyv3-stack-table-wrap"
      label="Tipovi naoružanja"
      columns={columns}
      rows={categoryStacks}
      selectedKey={selectedStackId}
      sort={sortConfig}
      onSortChange={onSortChange}
      onSelect={(stack) => Boolean(stack.actionStack ?? stack) && onSelectStack(stack)}
      rowClassName={resolveRowClass}
      rowProps={resolveRowProps}
      emptyTitle="Nema naoružanja"
      emptyMessage="Ova kategorija nema tipova naoružanja."
    />
  );
}

export default ArmyWeaponStackTable;
