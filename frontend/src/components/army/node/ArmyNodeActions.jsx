import { Link } from 'react-router-dom';
import ArmyActionMenu from '../../ArmyActionMenu';
import { resolveGroupDeleteError } from '../../../utils/armyCommandCenterUi';
import { resolveGroupTransferBlockReason } from '../../../utils/armyCrossTransferUi';
import { resolveFormationAction } from '../../../utils/armyFormationUi';

// Akcije izabranog cvora: ceste su dugmad, rijetke u meniju "Jos" sa opisom ili razlogom zabrane (REQ-SW-483).
function ArmyNodeActions({
  commandCenter, isSaving = false, extraAction = null, onCreateRootGroup, onBuyWeapon, onEditGroup, onCreateChild,
  onConvertGroup, onDeleteGroup, onDisbandUnit, onGroupArmyTransfer, onSetGroupFormation
}) {
  const { childGroups, index, selectedNode: node, simulationId } = commandCenter;

  if (node.isArmyRoot) {
    return (
      <div className="army-node-actions">
        {extraAction}
        <button type="button" className="button secondary" onClick={onCreateRootGroup}>+ Nova grupa/jedinica</button>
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
      description: isHolding ? 'Naoruzanje podstabla se upija, podcvorovi se brisu' : 'Naoruzanje se rasporedjuje u nove jedinice',
      onClick: () => onConvertGroup(node)
    },
    {
      key: 'army',
      icon: '➜',
      label: 'Prebaci u drugu vojsku',
      description: 'Ceo cvor sa podstablom i naoruzanjem',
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
        description: 'Ljudstvo se demobilise, naoruzanje ide u Rezervu',
        tone: 'is-danger',
        onClick: () => onDisbandUnit?.(node)
      }
      : null,
    {
      key: 'delete',
      icon: '✕',
      label: 'Obrisi cvor',
      description: 'Brise se samo prazan cvor',
      tone: 'is-danger',
      disabledReason: resolveGroupDeleteError(node, childGroups.length),
      onClick: () => onDeleteGroup(node)
    }
  ];

  return (
    <div className="army-node-actions">
      {extraAction}
      <button type="button" className="button ghost" title="Naziv (sablon), nadredjena grupa, tip i ljudstvo" onClick={() => onEditGroup(node)}>✎ Izmeni</button>
      {isHolding ? (
        <button type="button" className="button ghost" disabled={!canAddChild} title={canAddChild ? 'Nova grupa ili jedinica ispod ove' : 'Najvise 4 nivoa ispod vojske'} onClick={() => onCreateChild(node)}>
          + Podgrupa
        </button>
      ) : null}
      {formationAction && !formationAction.disabledReason ? (
        <button type="button" className="button ghost" disabled={isSaving} title={formationAction.title} onClick={() => onSetGroupFormation(node, formationAction.action)}>
          {formationAction.label}
        </button>
      ) : null}
      <ArmyActionMenu label="Jos" items={menuItems} />
      {node.locationName ? <Link className="button ghost" to={`/simulations/${simulationId}/map?unit=${node.id}`}>Na mapi</Link> : null}
      <button type="button" className="button primary" onClick={() => onBuyWeapon(node)}>Naruci za ovaj cvor</button>
    </div>
  );
}

export default ArmyNodeActions;
