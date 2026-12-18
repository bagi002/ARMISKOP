import GamePanel from './ui/GamePanel';
import { useState } from 'react';
import ArmyWeaponStackTable from './ArmyWeaponStackTable';
import ArmyWeaponDrawer from './army/ArmyWeaponDrawer';
import ArmyCategoryRestrictions from './army/node/ArmyCategoryRestrictions';
import ArmyNodeHeader from './army/node/ArmyNodeHeader';
import useArmyStackTableView from '../hooks/useArmyStackTableView';
import { resolveCategoryTotals } from '../utils/armyWeaponStackPresentationUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { formatRoundedNumber } from '../utils/displayNumber';

// Naoruzanje izabranog cvora: sazeto zaglavlje sa plocicama kategorija, pretraga i tabela; klik na red
// otvara bocni panel, a brze akcije su u samom redu (REQ-SW-036, REQ-SW-271, REQ-SW-483, REQ-SW-484).
function ArmyNodeDetailPanel({ commandCenter, groupNameById, requestedCategory, reserveGroupId, isSaving = false, stackDrag = null, onCategoryChange, nodeActions, stackActions }) {
  const { detailStacks, selectedNode } = commandCenter;
  const tableView = useArmyStackTableView(detailStacks, selectedNode.id, requestedCategory);
  const [selectedStackId, setSelectedStackId] = useState(null);
  const selectedStack = detailStacks.find((stack) => stack.id === selectedStackId) ?? null;
  const readinessKinds = new Set(detailStacks.map((stack) => stack.readiness ?? 'active'));
  const showGroupHeads = tableView.categoryGroups.length > 1;
  const selectCategory = (category) => {
    tableView.setSearchTerm('');
    onCategoryChange(category);
  };

  return (
    <GamePanel chamfered={false} className="armyv3-detail-card">
      <ArmyNodeHeader
        commandCenter={commandCenter}
        nodeActions={nodeActions}
        isSaving={isSaving}
        activeCategory={tableView.isSearching ? null : tableView.activeCategory}
        onSelectCategory={selectCategory}
      />

      <ArmyCategoryRestrictions restrictions={commandCenter.categoryRestrictions} />

      <div className="armyv3-detail-toolbar">
        <span className="ui-muted armyv3-detail-count">
          {formatRoundedNumber(tableView.visibleStackCount)} od {formatRoundedNumber(tableView.totalStackCount)} tipova
          {stackDrag ? ' · red se moze prevuci na jedinicu u stablu' : ''}
        </span>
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
        <p className="ui-muted armyv3-empty-block">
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
                <span className="ui-muted">
                  {formatRoundedNumber(totals.quantity)} kom · {formatRoundedNumber(totals.points)} poena · {categoryStacks.length} tipova
                </span>
              </header>
            ) : null}
            <ArmyWeaponStackTable
              categoryStacks={categoryStacks}
              groupNameById={groupNameById}
              hideReadiness={readinessKinds.size === 1}
              isSaving={isSaving}
              reserveGroupId={reserveGroupId}
              selectedStackId={selectedStackId}
              sortConfig={tableView.sortConfig}
              stackDrag={stackDrag}
              onSortChange={tableView.toggleSort}
              onSelectStack={(stack) => setSelectedStackId(stack.id)}
              stackActions={stackActions}
            />
          </section>
        );
      })}

      {selectedStack ? (
        <ArmyWeaponDrawer stack={selectedStack} groupNameById={groupNameById} reserveGroupId={reserveGroupId} onClose={() => setSelectedStackId(null)} {...stackActions} />
      ) : null}
    </GamePanel>
  );
}

export default ArmyNodeDetailPanel;
