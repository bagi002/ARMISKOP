import { Link } from 'react-router-dom';
import ArmyActionMenu from '../../ArmyActionMenu';
import ArmyConsolidateWeaponsButton from './ArmyConsolidateWeaponsButton';
import { resolveGroupDeleteError } from '../../../utils/armyCommandCenterUi';
import { resolveGroupTransferBlockReason } from '../../../utils/armyCrossTransferUi';
import { resolveFormationAction } from '../../../utils/armyFormationUi';
import { GameButton } from '../../ui';
import ArmyNodeReserveTransfer from './ArmyNodeReserveTransfer';


// Akcije izabranog cvora: ceste su dugmad, rijetke u meniju "Jos" sa opisom ili razlogom zabrane (REQ-SW-483).
function ArmyNodeActions({
  commandCenter, isSaving = false, extraAction = null, onCreateRootGroup, onTransferFromReserve, onEditGroup, onCreateChild,
  onConvertGroup, onDeleteGroup, onDisbandUnit, onGroupArmyTransfer, onSetGroupFormation, onConsolidateWeapons
}) {
  const { childGroups, index, selectedNode: node, simulationId } = commandCenter;

  if (node.isArmyRoot) {
    return (
      <div className="army-node-actions">
        {extraAction}
        <GameButton onClick={onCreateRootGroup}>+ Nova grupa/jedinica</GameButton>
        <ArmyConsolidateWeaponsButton node={node} isSaving={isSaving} onConsolidateWeapons={onConsolidateWeapons} />
      </div>
    );
  }

  const isHolding = node.type === 'holding';
  const isUnit = node.type === 'unit' && !node.isDefault;
  const formationAction = resolveFormationAction(node);
  const canAddChild = node.canAddChild !== false;
  const menuItems = [
    {
      key: 'convert',
      icon: '⇅',
      label: isHolding ? 'Pretvori u jedinicu' : 'Pretvori u holding',
      description: isHolding ? 'Naoružanje podstabla se upija, podčvorovi se brišu' : 'Naoružanje se raspoređuje u nove jedinice',
      onClick: () => onConvertGroup(node)
    },
    {
      key: 'army',
      icon: '➜',
      label: 'Prebaci u drugu vojsku',
      description: 'Cijeli čvor sa podstablom i naoružanjem',
      disabledReason: resolveGroupTransferBlockReason(node, index.groups),
      onClick: () => onGroupArmyTransfer(node)
    },
    formationAction?.disabledReason
      ? { key: 'formation', icon: 'R', label: formationAction.label, disabledReason: formationAction.disabledReason, onClick: () => {} }
      : null,
    isUnit
      ? {
        key: 'disband',
        icon: '⚑',
        label: 'Raspusti jedinicu',
        description: 'Ljudstvo se demobiliše, naoružanje ide u Rezervu',
        tone: 'is-danger',
        onClick: () => onDisbandUnit?.(node)
      }
      : null,
    {
      key: 'delete',
      icon: '✕',
      label: 'Obriši čvor',
      description: 'Briše se samo prazan čvor',
      tone: 'is-danger',
      disabledReason: resolveGroupDeleteError(node, childGroups.length),
      onClick: () => onDeleteGroup(node)
    }
  ];

  return (
    <div className="army-node-actions">
      {extraAction}
      <GameButton variant="ghost" title="Naziv (šablon), nadređena grupa, tip i ljudstvo" onClick={() => onEditGroup(node)}>✎ Izmijeni</GameButton>
      {isHolding ? (
        <GameButton variant="ghost" disabled={!canAddChild} title={canAddChild ? 'Nova grupa ili jedinica ispod ove' : 'Najvise 4 nivoa ispod vojske'} onClick={() => onCreateChild(node)}>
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
        <ArmyNodeReserveTransfer unit={node} reserveStacks={commandCenter.reserveStacks ?? []} onPick={onTransferFromReserve} />
      ) : null}
    </div>
  );
}

export default ArmyNodeActions;
