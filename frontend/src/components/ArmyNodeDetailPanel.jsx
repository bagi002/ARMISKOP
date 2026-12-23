import GamePanel from './ui/GamePanel';
import { useState } from 'react';
import ArmyWeaponStackTable from './ArmyWeaponStackTable';
import ArmyWeaponDrawer from './army/ArmyWeaponDrawer';
import ArmyCategoryRestrictions from './army/node/ArmyCategoryRestrictions';
import ArmyNodeHeader from './army/node/ArmyNodeHeader';
import useArmyStackTableView from '../hooks/useArmyStackTableView';
import { filterRenewalStacks, resolveCategoryTotals } from '../utils/armyWeaponStackPresentationUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { EmptyState, GameButton } from './ui';
import { SUMMARY_COLUMNS } from './ArmyWeaponStackColumns';
import { ALL_CATEGORIES } from '../utils/armyPageViewsUi';
import { formatWeaponStat } from '../utils/procurementUi';

// Naoruzanje izabranog cvora: sazeto zaglavlje sa plocicama kategorija, pretraga i tabela; klik na red
// otvara bocni panel, a brze akcije su u samom redu (REQ-SW-036, REQ-SW-271, REQ-SW-483, REQ-SW-484).
function ArmyNodeDetailPanel({ desk, army, resolveOrderLink, renewal = null, ledger = null, missingNode, openFormation, commandCenter, groupNameById, requestedCategory, reserveGroupId, isSaving = false, stackDrag = null, onCategoryChange, nodeActions, stackActions, incomingByNode }) {
  const { detailStacks, selectedNode } = commandCenter;
  const tableView = useArmyStackTableView(detailStacks, selectedNode.id, requestedCategory, desk, renewal?.isActive ? renewal.ids : null);
  const renewalCount = renewal ? filterRenewalStacks(detailStacks, renewal.ids).length : 0;
  const [showSpecs, setShowSpecs] = useState(false);
  const [selectedStackId, setSelectedStackId] = useState(null);
  const selectedStack = detailStacks.find((stack) => stack.id === selectedStackId) ?? null;
  const readinessKinds = new Set(detailStacks.map((stack) => stack.readiness ?? 'active'));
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
    : renewal?.isActive ? 'Ovdje nema opreme koju treba obnoviti ili povući.'
    : desk && tableView.activeCategory !== ALL_CATEGORIES
      ? `U kategoriji „${tableView.activeCategory}“ nema raspoređenog naoružanja.`
      : `U čvoru „${resolveArmyGroupDisplayName(selectedNode)}“ trenutno nema raspoređenog naoružanja.`;

  return (
    <GamePanel main={!desk} className={desk ? 'armyv3-detail-card ks-army-inventory-record' : 'armyv3-detail-card'}>
      <ArmyNodeHeader
        desk={desk}
        army={army}
        resolveOrderLink={resolveOrderLink}
        missingNode={missingNode}
        openFormation={openFormation}
        commandCenter={commandCenter}
        incomingByNode={incomingByNode}
        ledger={ledger}
        nodeActions={nodeActions}
        isSaving={isSaving}
        activeCategory={tableView.isSearching || renewal?.isActive ? null : tableView.activeCategory}
        onSelectCategory={selectCategory}
      />

      <ArmyCategoryRestrictions restrictions={commandCenter.categoryRestrictions} />

      <div className="armyv3-detail-toolbar">
        <span className="ui-muted armyv3-detail-count" aria-live={desk ? 'polite' : undefined}>
          {formatRoundedNumber(tableView.visibleStackCount)} od {formatRoundedNumber(tableView.totalStackCount)} tipova
          {!desk && stackDrag ? ' · red se može prevući na jedinicu u stablu' : ''}
        </span>
        <input
          type="search"
          className="armyv3-detail-search"
          value={tableView.searchTerm}
          placeholder={desk ? 'Traži naoružanje u svim kategorijama' : 'Traži naoružanje (sve kategorije)'}
          aria-label="Pretraga naoružanja izabranog čvora"
          onChange={(event) => tableView.setSearchTerm(event.target.value)}
        />
        {renewalCount > 0 || renewal?.isActive ? (
          <GameButton size="small" variant={renewal.isActive ? 'secondary' : 'ghost'} aria-pressed={renewal.isActive} title="Stanje ispod 70% ili najmanje 20 godina bez modernizacije"
            onClick={() => renewal.onChange(!renewal.isActive)}>Za obnovu ({formatRoundedNumber(renewalCount)})</GameButton>
        ) : null}
        {desk ? <GameButton size="small" variant="ghost" aria-pressed={showSpecs} onClick={toggleSpecs}>Tehnički podaci</GameButton> : null}
      </div>

      <div className={desk ? 'ks-inventory-rows' : undefined}>
      {tableView.categoryGroups.length === 0 ? (
        desk ? <EmptyState announce title={tableView.isSearching ? 'Nema rezultata' : 'Nema naoružanja'} message={emptyMessage}
          action={tableView.isSearching
            ? <GameButton size="small" onClick={() => tableView.setSearchTerm('')}>Obriši pretragu</GameButton>
            : renewal?.isActive ? <GameButton size="small" onClick={() => renewal.onChange(false)}>Sve naoružanje</GameButton>
            : tableView.activeCategory !== ALL_CATEGORIES && detailStacks.length > 0
              ? <GameButton size="small" onClick={() => selectCategory(ALL_CATEGORIES)}>Sve kategorije</GameButton> : null} />
          : <p className="ui-muted armyv3-empty-block">{emptyMessage}</p>
      ) : tableView.categoryGroups.map(([categoryLabel, categoryStacks]) => {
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
              compact={desk && !showSpecs}
              categoryStacks={categoryStacks}
              groupNameById={groupNameById}
              hideReadiness={!desk && readinessKinds.size === 1}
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
      </div>

      {selectedStack ? (
        <ArmyWeaponDrawer stack={selectedStack} groupNameById={groupNameById} reserveGroupId={reserveGroupId} onClose={() => setSelectedStackId(null)} {...stackActions} />
      ) : null}
    </GamePanel>
  );
}

export default ArmyNodeDetailPanel;
