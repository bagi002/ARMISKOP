import ArmyActionMenu from '../../ArmyActionMenu';
import ArmyConsolidateWeaponsButton from './ArmyConsolidateWeaponsButton';
import { resolveFormationAction } from '../../../utils/armyFormationUi';
import { listNodeMenuActions } from '../../../utils/armyNodeActionsUi';
import { GameButton } from '../../ui';
import ArmyNodeReserveTransfer from './ArmyNodeReserveTransfer';

// Akcije izabranog cvora: ceste su dugmad, rijetke u meniju "Jos" sa opisom ili razlogom zabrane (REQ-SW-483).
// hasMainAction: glavna radnja ploce je u nalazu ispod naslova, pa prebacivanje ovdje nije istaknuto (REQ-SW-1435).
function ArmyNodeActions({
  commandCenter, isSaving = false, extraAction = null, onCreateRootGroup, onTransferFromReserve, onEditGroup, onCreateChild,
  onConvertGroup, onDeleteGroup, onDisbandUnit, onGroupArmyTransfer, onSetGroupFormation, onConsolidateWeapons, onPullFromLessElite, hasMainAction = false
}) {
  const { childGroups, index, selectedNode: node, simulationId } = commandCenter;

  if (node.isArmyRoot) {
    return (
      <div className="army-node-actions">
        {extraAction}
        <GameButton onClick={onCreateRootGroup}>+ Nova grupa/jedinica</GameButton>
        <ArmyConsolidateWeaponsButton node={node} isSaving={isSaving} onConsolidateWeapons={onConsolidateWeapons} />
        {onPullFromLessElite ? <GameButton variant="ghost" disabled={isSaving} title="Najelitnije jedinice dobijaju najjače naoružanje, pa redom" onClick={() => onPullFromLessElite(node)}>Presortiraj po elitnosti</GameButton> : null}
      </div>
    );
  }

  const isHolding = node.type === 'holding';
  const isUnit = node.type === 'unit' && !node.isDefault;
  const formationAction = resolveFormationAction(node);
  const canAddChild = node.canAddChild !== false;
  // Rezervni sastav je dugme u redu; u meniju ostaje samo kada je zabranjen, sa razlogom.
  const menuItems = listNodeMenuActions({
    node, childCount: childGroups.length, groups: index.groups, handlers: { onConvertGroup, onDeleteGroup, onDisbandUnit, onGroupArmyTransfer, onSetGroupFormation, onPullFromLessElite }
  }).filter((item) => item.key !== 'formation' || item.disabledReason)
    .map((item) => (item.key === 'pull' && isSaving ? { ...item, disabledReason: 'Sačekaj da se prethodna izmjena sačuva.' } : item));

  return (
    <div className="army-node-actions">
      {extraAction}
      <GameButton variant="ghost" title="Naziv (šablon), nadređena grupa, tip i ljudstvo" onClick={() => onEditGroup(node)}>✎ Izmijeni</GameButton>
      {isHolding ? (
        <GameButton variant="ghost" disabled={!canAddChild} title={canAddChild ? 'Nova grupa ili jedinica ispod ove' : 'Najviše 4 nivoa ispod vojske'} onClick={() => onCreateChild(node)}>
          + Podgrupa
        </GameButton>
      ) : null}
      {formationAction && !formationAction.disabledReason ? (
        <GameButton variant="ghost" disabled={isSaving} title={formationAction.title} onClick={() => onSetGroupFormation(node, formationAction.action)}>
          {formationAction.label}
        </GameButton>
      ) : null}
      <ArmyConsolidateWeaponsButton node={node} isSaving={isSaving} onConsolidateWeapons={onConsolidateWeapons} />
      <ArmyActionMenu label="Još" items={menuItems} />
      {node.locationName ? <GameButton variant="ghost" to={`/simulations/${simulationId}/map?unit=${node.id}`}>Na mapi</GameButton> : null}
      {isUnit && onTransferFromReserve ? (
        <ArmyNodeReserveTransfer unit={node} reserveStacks={commandCenter.reserveStacks ?? []} onPick={onTransferFromReserve} isMain={!hasMainAction} />
      ) : null}
    </div>
  );
}

export default ArmyNodeActions;
