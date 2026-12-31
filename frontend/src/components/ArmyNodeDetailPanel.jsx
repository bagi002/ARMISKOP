import GamePanel from './ui/GamePanel';
import { useMemo, useState } from 'react';
import ArmyWeaponStackTable from './ArmyWeaponStackTable';
import ArmyWeaponDrawer from './army/ArmyWeaponDrawer';
import ArmyCategoryRestrictions from './army/node/ArmyCategoryRestrictions';
import ArmyNodeHeader from './army/node/ArmyNodeHeader';
import useArmyStackTableView from '../hooks/useArmyStackTableView';
import useNodeWear from '../hooks/useNodeWear';
import { filterRenewalStacks, resolveCategoryTotals } from '../utils/armyWeaponStackPresentationUi';
import { listFieldStacks } from '../utils/armyWearUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { EmptyState, GameButton } from './ui';
import { SUMMARY_COLUMNS } from './ArmyWeaponStackColumns';
import { ALL_CATEGORIES } from '../utils/armyPageViewsUi';
import { formatWeaponStat } from '../utils/procurementUi';

// Naoruzanje izabranog cvora: sazeto zaglavlje sa plocicama kategorija, pretraga i tabela; klik na red
// otvara bocni panel, a brze akcije su u samom redu (REQ-SW-036, REQ-SW-271, REQ-SW-483, REQ-SW-484).
function ArmyNodeDetailPanel({ army, resolveOrderLink, wornFilter = null, onWornChange, missingNode, commandCenter, groupNameById, requestedCategory, reserveGroupId, isSaving = false, stackDrag = null, onCategoryChange, nodeActions, stackActions, incomingByNode }) {
  const { detailStacks, nodeStacks, selectedNode } = commandCenter;
  const wearStacks = useMemo(() => listFieldStacks(nodeStacks, army.defaultGroupId, selectedNode.id), [nodeStacks, army.defaultGroupId, selectedNode.id]);
  const renewal = useNodeWear(wearStacks, army.marketPoints, wornFilter);
  const tableView = useArmyStackTableView(detailStacks, selectedNode.id, requestedCategory, renewal.isActive ? renewal.ids : null);
  const renewalCount = filterRenewalStacks(detailStacks, renewal.ids).length;
  const [showSpecs, setShowSpecs] = useState(false);
  const [selectedStackId, setSelectedStackId] = useState(null);
  const selectedStack = detailStacks.find((stack) => stack.id === selectedStackId) ?? null;
  const showGroupHeads = tableView.categoryGroups.length > 1;
  const selectCategory = (category) => {
    tableView.setSearchTerm('');
    onCategoryChange(category);
  };
  const toggleSpecs = () => {
    if (showSpecs && !SUMMARY_COLUMNS.has(tableView.sortConfig.key)) tableView.resetSort();
    setShowSpecs(!showSpecs);
  };
  const emptyMessage = tableView.isSearching
    ? 'Nijedan tip naoružanja u ovom čvoru ne odgovara pretrazi.'
    : renewal.isActive ? selectedNode.isArmyRoot ? 'Jedinice nemaju opremu koju treba obnoviti ili povući. Rezerva se ovdje ne broji.' : 'Ovdje nema opreme koju treba obnoviti ili povući.'
    : tableView.activeCategory !== ALL_CATEGORIES
      ? `U kategoriji „${tableView.activeCategory}“ nema raspoređenog naoružanja.`
      : `U čvoru „${resolveArmyGroupDisplayName(selectedNode)}“ trenutno nema raspoređenog naoružanja.`;

  return (
    <GamePanel className="armyv3-detail-card ks-army-inventory-record">
      <ArmyNodeHeader
        army={army}
        resolveOrderLink={resolveOrderLink}
        missingNode={missingNode}
        commandCenter={commandCenter}
        incomingByNode={incomingByNode}
        renewal={renewal}
        onWornChange={onWornChange}
        nodeActions={nodeActions}
        isSaving={isSaving}
        activeCategory={tableView.isSearching ? null : renewal.isActive ? renewal.category?.label ?? null : tableView.activeCategory}
        onSelectCategory={selectCategory}
      />

      <ArmyCategoryRestrictions restrictions={commandCenter.categoryRestrictions} />

      <div className="armyv3-detail-toolbar">
        <span className="ui-muted armyv3-detail-count" aria-live="polite">
          {formatRoundedNumber(tableView.visibleStackCount)} od {formatRoundedNumber(tableView.totalStackCount)} tipova
        </span>
        <input
          type="search"
          className="armyv3-detail-search"
          value={tableView.searchTerm}
          placeholder="Traži naoružanje u svim kategorijama"
          aria-label="Pretraga naoružanja izabranog čvora"
          onChange={(event) => tableView.setSearchTerm(event.target.value)}
        />
        {renewalCount > 0 || renewal.isActive ? (
          <GameButton size="small" variant={renewal.isActive ? 'secondary' : 'ghost'} aria-pressed={renewal.isActive} title="Stanje ispod 70% ili poeni ispod 60% prosjeka ponude na tržištu. Cijela vojska se broji bez Rezerve."
            onClick={() => onWornChange(!renewal.isActive)}>Za obnovu{renewal.category ? `: ${renewal.category.label}` : ''} ({formatRoundedNumber(renewalCount)})</GameButton>
        ) : null}
        <GameButton size="small" variant="ghost" aria-pressed={showSpecs} onClick={toggleSpecs}>Tehnički podaci</GameButton>
      </div>

      <div className="ks-inventory-rows">
      {tableView.categoryGroups.length === 0 ? <EmptyState announce title={tableView.isSearching ? 'Nema rezultata' : 'Nema naoružanja'} message={emptyMessage}
          action={tableView.isSearching
            ? <GameButton size="small" onClick={() => tableView.setSearchTerm('')}>Obriši pretragu</GameButton>
            : renewal.isActive ? <GameButton size="small" onClick={() => onWornChange(false)}>Sve naoružanje</GameButton>
            : tableView.activeCategory !== ALL_CATEGORIES && detailStacks.length > 0
              ? <GameButton size="small" onClick={() => selectCategory(ALL_CATEGORIES)}>Sve kategorije</GameButton> : null} /> : tableView.categoryGroups.map(([categoryLabel, categoryStacks]) => {
        const totals = resolveCategoryTotals(categoryStacks);
        return (
          <section key={`${selectedNode.id}-${categoryLabel}`} className="armyv3-category-block">
            {showGroupHeads ? (
              <header className="armyv3-category-head">
                <h3>{categoryLabel}</h3>
                <span className="ui-muted">
                  {formatRoundedNumber(totals.quantity)} kom · {formatWeaponStat(totals.points)} poena · {categoryStacks.length} tipova
                </span>
              </header>
            ) : null}
            <ArmyWeaponStackTable
              compact={!showSpecs}
              categoryStacks={categoryStacks}
              groupNameById={groupNameById}
              isSaving={isSaving}
              deadEndIds={renewal.wear.deadEndIds}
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
      </div>

      {selectedStack ? (
        <ArmyWeaponDrawer stack={selectedStack} groupNameById={groupNameById} reserveGroupId={reserveGroupId} onClose={() => setSelectedStackId(null)} {...stackActions} />
      ) : null}
    </GamePanel>
  );
}

export default ArmyNodeDetailPanel;
