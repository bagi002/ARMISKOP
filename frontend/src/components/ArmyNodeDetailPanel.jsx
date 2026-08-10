import ArmyNodeDetailHeader from './ArmyNodeDetailHeader';
import ArmyWeaponStackTable from './ArmyWeaponStackTable';
import useArmyStackTableView from '../hooks/useArmyStackTableView';
import { resolveCategoryTotals } from '../utils/armyWeaponStackPresentationUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { formatRoundedNumber } from '../utils/displayNumber';

function ArmyNodeDetailPanel({
  commandCenter,
  groupNameById,
  onBuyWeapon,
  onEditGroup,
  onCreateChild,
  onConvertGroup,
  onDeleteGroup,
  onTransfer,
  onArmyTransfer,
  onGroupArmyTransfer,
  onModernize,
  onRetire
}) {
  const { detailStacks, selectedNode } = commandCenter;
  const tableView = useArmyStackTableView(detailStacks, selectedNode.id);
  const isFiltering = tableView.searchTerm.trim().length > 0 || tableView.categoryFilter !== tableView.allCategoriesValue;

  return (
    <section className="panel-card armyv3-detail-card">
      <ArmyNodeDetailHeader
        commandCenter={commandCenter}
        onBuyWeapon={onBuyWeapon}
        onEditGroup={onEditGroup}
        onCreateChild={onCreateChild}
        onConvertGroup={onConvertGroup}
        onDeleteGroup={onDeleteGroup}
        onGroupArmyTransfer={onGroupArmyTransfer}
      />

      <div className="armyv3-detail-toolbar">
        <input
          type="search"
          className="armyv3-detail-search"
          value={tableView.searchTerm}
          placeholder="Pretrazi naoruzanje u ovom cvoru"
          aria-label="Pretraga naoruzanja izabranog cvora"
          onChange={(event) => tableView.setSearchTerm(event.target.value)}
        />

        <div className="armyv3-category-chips" role="group" aria-label="Filter po kategoriji">
          <button
            type="button"
            className={`armyv3-chip${tableView.categoryFilter === tableView.allCategoriesValue ? ' is-active' : ''}`}
            onClick={() => tableView.setCategoryFilter(tableView.allCategoriesValue)}
          >
            Sve kategorije
          </button>
          {tableView.categoryOptions.map((option) => (
            <button
              key={option.label}
              type="button"
              className={`armyv3-chip${tableView.categoryFilter === option.label ? ' is-active' : ''}`}
              onClick={() => tableView.setCategoryFilter(option.label)}
            >
              {option.label}
              <strong>{formatRoundedNumber(option.quantity)}</strong>
            </button>
          ))}
        </div>

        <p className="muted-text armyv3-detail-count">
          Tipova: {formatRoundedNumber(tableView.visibleStackCount)} / {formatRoundedNumber(tableView.totalStackCount)}
        </p>
      </div>

      {tableView.categoryGroups.length === 0 ? (
        <p className="muted-text armyv3-empty-block">
          {isFiltering
            ? 'Nijedan tip naoruzanja u ovom cvoru ne odgovara pretrazi ili filteru.'
            : `U cvoru "${resolveArmyGroupDisplayName(selectedNode)}" trenutno nema rasporedjenog naoruzanja.`}
        </p>
      ) : (
        <div className="armyv3-category-list">
          {tableView.categoryGroups.map(([categoryLabel, categoryStacks]) => {
            const categoryTotals = resolveCategoryTotals(categoryStacks);
            const isCollapsed = tableView.collapsedCategories.has(categoryLabel);

            return (
              <section key={`${selectedNode.id}-${categoryLabel}`} className="armyv3-category-block">
                <header className="armyv3-category-head">
                  <button
                    type="button"
                    className="armyv3-category-toggle"
                    aria-expanded={!isCollapsed}
                    onClick={() => tableView.toggleCategory(categoryLabel)}
                  >
                    <span aria-hidden="true">{isCollapsed ? '+' : '−'}</span>
                    <h3>{categoryLabel}</h3>
                  </button>

                  <div className="armyv3-category-metrics">
                    <span>
                      Kolicina <strong>{formatRoundedNumber(categoryTotals.quantity)}</strong>
                    </span>
                    <span>
                      Poeni <strong>{formatRoundedNumber(categoryTotals.points)}</strong>
                    </span>
                    <span>
                      Tipova <strong>{formatRoundedNumber(categoryStacks.length)}</strong>
                    </span>
                  </div>
                </header>

                {isCollapsed ? null : (
                  <ArmyWeaponStackTable
                    categoryStacks={categoryStacks}
                    groupNameById={groupNameById}
                    sortConfig={tableView.sortConfig}
                    onSortChange={tableView.toggleSort}
                    onTransfer={onTransfer}
                    onArmyTransfer={onArmyTransfer}
                    onModernize={onModernize}
                    onRetire={onRetire}
                  />
                )}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default ArmyNodeDetailPanel;
