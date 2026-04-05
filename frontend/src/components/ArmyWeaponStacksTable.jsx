import { Fragment, useEffect, useMemo, useState } from 'react';
import { armyCategoryLabels } from '../utils/simulationArmyDetailsUi';
import { buildChildrenByParent, groupStacksByCategory, resolveSubtreeGroupIds, resolveVisibleGroups } from '../utils/armyWeaponTreeUi';
import { resolveHoldingDetailStacks } from '../utils/holdingWeaponDetailsUi';
import ArmyWeaponDetailsCategoryTable from './ArmyWeaponDetailsCategoryTable';

function ArmyWeaponStacksTable({ groups, stacks, groupNameById, onTransfer, onModernize, onRetire }) {
  const [expandedTreeIds, setExpandedTreeIds] = useState(new Set());
  const [expandedDetailIds, setExpandedDetailIds] = useState(new Set());
  const childrenByParent = useMemo(() => buildChildrenByParent(groups), [groups]);

  useEffect(() => {
    setExpandedTreeIds(new Set((childrenByParent.get(null) ?? []).map((group) => Number(group.id))));
    setExpandedDetailIds(new Set());
  }, [childrenByParent]);

  const visibleGroups = useMemo(
    () => resolveVisibleGroups(groups, childrenByParent, expandedTreeIds),
    [groups, childrenByParent, expandedTreeIds]
  );

  const toggleTree = (groupId) =>
    setExpandedTreeIds((previous) => {
      const next = new Set(previous);
      if (next.has(Number(groupId))) {
        next.delete(Number(groupId));
      } else {
        next.add(Number(groupId));
      }
      return next;
    });

  const toggleDetails = (groupId) =>
    setExpandedDetailIds((previous) => {
      const normalizedGroupId = Number(groupId);

      if (previous.has(normalizedGroupId)) {
        return new Set();
      }

      return new Set([normalizedGroupId]);
    });

  const resolvePurchaseYearLabel = (purchaseYear) => {
    const numericYear = Number(purchaseYear);
    if (Number.isInteger(numericYear) && numericYear > 0) {
      return numericYear.toLocaleString('sr-RS');
    }
    return 'N/A';
  };

  return (
    <div className="armies-table-wrap">
      <table className="armies-table army-stacks-tree-table">
        <thead>
          <tr>
            <th scope="col">Grupa / Jedinica</th>
            {armyCategoryLabels.map((category) => (
              <th key={category.key} scope="col">
                {category.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visibleGroups.length === 0 ? (
            <tr>
              <td colSpan={7} className="muted-text">
                U vojsci trenutno nema grupa ni rasporedjenog naoruzanja.
              </td>
            </tr>
          ) : (
            visibleGroups.map((group) => {
              const childCount = (childrenByParent.get(Number(group.id)) ?? []).length;
              const canExpandTree = childCount > 0;
              const isTreeExpanded = expandedTreeIds.has(Number(group.id));
              const isDetailsExpanded = expandedDetailIds.has(Number(group.id));
              const subtreeGroupIds = resolveSubtreeGroupIds(childrenByParent, group.id);
              const subtreeStacks = stacks.filter((stack) => subtreeGroupIds.has(Number(stack.groupId)));
              const detailStacks = group.type === 'holding' ? resolveHoldingDetailStacks(subtreeStacks) : subtreeStacks;
              const categoryGroups = groupStacksByCategory(detailStacks);

              return (
                <Fragment key={group.id}>
                  <tr className="army-stack-summary-row" onClick={() => toggleDetails(group.id)}>
                    <td>
                      <div className="army-tree-row" style={{ '--tree-depth': group.depth }}>
                        <span className="army-tree-spacer" />
                        {canExpandTree ? (
                          <button
                            type="button"
                            className="army-tree-toggle"
                            aria-label={isTreeExpanded ? 'Sakrij podgrupe' : 'Prikazi podgrupe'}
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleTree(group.id);
                            }}
                          >
                            {isTreeExpanded ? '−' : '+'}
                          </button>
                        ) : (
                          <span className="army-tree-leaf" aria-hidden="true">
                            •
                          </span>
                        )}
                        <div className="army-group-name">
                          <strong>{group.name}</strong>
                          {group.type === 'holding' ? <span className="state-badge confederation">Holding</span> : null}
                        </div>
                      </div>
                    </td>
                    {armyCategoryLabels.map((category) => (
                      <td key={`${group.id}-${category.key}`} className="army-stack-count-cell">
                        <strong>{(group[category.key] ?? 0).toLocaleString('sr-RS')}</strong>
                      </td>
                    ))}
                  </tr>

                  {isDetailsExpanded ? (
                    <tr className="army-details-row">
                      <td colSpan={7}>
                        {categoryGroups.length === 0 ? (
                          <p className="muted-text">U ovoj grani strukture trenutno nema konkretnog naoruzanja.</p>
                        ) : (
                          <div className="army-stack-category-list">
                            {categoryGroups.map(([categoryLabel, categoryStacks]) => (
                              <section key={`${group.id}-${categoryLabel}`} className="army-stack-category-card">
                                <h3>
                                  {categoryLabel} ({categoryStacks.reduce((sum, stack) => sum + Number(stack.quantity ?? 0), 0).toLocaleString('sr-RS')})
                                </h3>
                                <ArmyWeaponDetailsCategoryTable
                                  categoryStacks={categoryStacks}
                                  groupNameById={groupNameById}
                                  onTransfer={onTransfer}
                                  onModernize={onModernize}
                                  onRetire={onRetire}
                                  resolvePurchaseYearLabel={resolvePurchaseYearLabel}
                                />
                              </section>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export default ArmyWeaponStacksTable;
