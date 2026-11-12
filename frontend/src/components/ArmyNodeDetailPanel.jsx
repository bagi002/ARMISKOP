import { useState } from 'react';
import ArmyNodeDetailHeader from './ArmyNodeDetailHeader';
import ArmyWeaponStackTable from './ArmyWeaponStackTable';
import ArmyWeaponDrawer from './army/ArmyWeaponDrawer';
import useArmyStackTableView from '../hooks/useArmyStackTableView';
import { resolveCategoryTotals } from '../utils/armyWeaponStackPresentationUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { formatRoundedNumber } from '../utils/displayNumber';

function CategoryTabs({ tableView, onCategoryChange }) {
  const tabs = [
    { label: tableView.allCategoriesValue, title: 'Sve', quantity: tableView.categoryOptions.reduce((sum, option) => sum + option.quantity, 0) },
    ...tableView.categoryOptions.map((option) => ({ label: option.label, title: option.label, quantity: option.quantity }))
  ];
  return (
    <div className="army-category-tabs" role="tablist" aria-label="Kategorija naoruzanja">
      {tabs.map((tab) => (
        <button
          key={tab.label}
          type="button"
          role="tab"
          aria-selected={!tableView.isSearching && tableView.activeCategory === tab.label}
          className={!tableView.isSearching && tableView.activeCategory === tab.label ? 'active' : ''}
          onClick={() => onCategoryChange(tab.label)}
        >
          {tab.title} <b>{formatRoundedNumber(tab.quantity)}</b>
        </button>
      ))}
    </div>
  );
}

// Naoruzanje izabranog cvora: kartice kategorija, pretraga, tabela; klik na red otvara bocni panel (REQ-SW-036, REQ-SW-271).
function ArmyNodeDetailPanel({ commandCenter, groupNameById, requestedCategory, onCategoryChange, nodeActions, stackActions }) {
  const { detailStacks, selectedNode } = commandCenter;
  const tableView = useArmyStackTableView(detailStacks, selectedNode.id, requestedCategory);
  const [selectedStackId, setSelectedStackId] = useState(null);
  const selectedStack = detailStacks.find((stack) => stack.id === selectedStackId) ?? null;
  const readinessKinds = new Set(detailStacks.map((stack) => stack.readiness ?? 'active'));
  const showGroupHeads = tableView.categoryGroups.length > 1;

  return (
    <section className="panel-card armyv3-detail-card">
      <ArmyNodeDetailHeader commandCenter={commandCenter} {...nodeActions} />

      <div className="armyv3-detail-toolbar">
        <CategoryTabs tableView={tableView} onCategoryChange={onCategoryChange} />
        <input
          type="search"
          className="armyv3-detail-search"
          value={tableView.searchTerm}
          placeholder="Trazi naoruzanje (sve kategorije)"
          aria-label="Pretraga naoruzanja izabranog cvora"
          onChange={(event) => tableView.setSearchTerm(event.target.value)}
        />
      </div>

      {tableView.categoryGroups.length === 0 ? (
        <p className="muted-text armyv3-empty-block">
          {tableView.isSearching
            ? 'Nijedan tip naoruzanja u ovom cvoru ne odgovara pretrazi.'
            : `U cvoru "${resolveArmyGroupDisplayName(selectedNode)}" trenutno nema rasporedjenog naoruzanja.`}
        </p>
      ) : tableView.categoryGroups.map(([categoryLabel, categoryStacks]) => {
        const totals = resolveCategoryTotals(categoryStacks);
        return (
          <section key={`${selectedNode.id}-${categoryLabel}`} className="armyv3-category-block">
            {showGroupHeads ? (
              <header className="armyv3-category-head">
                <h3>{categoryLabel}</h3>
                <span className="muted-text">
                  {formatRoundedNumber(totals.quantity)} kom · {formatRoundedNumber(totals.points)} poena · {categoryStacks.length} tipova
                </span>
              </header>
            ) : null}
            <ArmyWeaponStackTable
              categoryStacks={categoryStacks}
              groupNameById={groupNameById}
              hideReadiness={readinessKinds.size === 1}
              selectedStackId={selectedStackId}
              sortConfig={tableView.sortConfig}
              onSortChange={tableView.toggleSort}
              onSelectStack={(stack) => setSelectedStackId(stack.id)}
            />
          </section>
        );
      })}

      {selectedStack ? (
        <ArmyWeaponDrawer stack={selectedStack} groupNameById={groupNameById} onClose={() => setSelectedStackId(null)} {...stackActions} />
      ) : null}
    </section>
  );
}

export default ArmyNodeDetailPanel;
