import { resolveGroupDeleteError } from '../utils/armyCommandCenterUi';
import { resolveGroupTransferBlockReason } from '../utils/armyCrossTransferUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { formatRoundedNumber } from '../utils/displayNumber';

function resolveNodeTypeLabel(node) {
  if (node.isArmyRoot) {
    return 'Cela vojska';
  }

  return node.type === 'holding' ? 'Holding grupa' : 'Jedinica';
}

function ArmyNodeDetailHeader({
  commandCenter,
  onBuyWeapon,
  onEditGroup,
  onCreateChild,
  onConvertGroup,
  onDeleteGroup,
  onGroupArmyTransfer
}) {
  const { breadcrumb, childGroups, selectNode, selectedNode } = commandCenter;
  const isHoldingScope = selectedNode.isArmyRoot || selectedNode.type === 'holding';
  const deleteError = selectedNode.isArmyRoot ? '' : resolveGroupDeleteError(selectedNode, childGroups.length);
  const groupTransferBlockReason = selectedNode.isArmyRoot
    ? ''
    : resolveGroupTransferBlockReason(selectedNode, commandCenter.index.groups);
  const selectedNodeName = resolveArmyGroupDisplayName(selectedNode);

  const nodeStats = [
    { key: 'total', label: 'Ukupno naoruzanja', value: formatRoundedNumber(selectedNode.totalWeaponCount ?? 0) },
    { key: 'direct', label: 'Direktno u cvoru', value: formatRoundedNumber(selectedNode.directTotalWeaponCount ?? 0) },
    { key: 'points', label: 'Poeni', value: formatRoundedNumber(selectedNode.points ?? 0) },
    { key: 'children', label: 'Direktnih podcvorova', value: formatRoundedNumber(childGroups.length) }
  ];

  return (
    <header className="armyv3-detail-head">
      <nav className="armyv3-breadcrumb" aria-label="Putanja izabranog cvora">
        {breadcrumb.map((crumb, crumbIndex) => (
          <span key={crumb.id} className="armyv3-breadcrumb-item">
            {crumbIndex > 0 ? <span aria-hidden="true">›</span> : null}
            <button
              type="button"
              className="armyv3-breadcrumb-link"
              disabled={crumb.id === selectedNode.id}
              onClick={() => selectNode(crumb.id)}
            >
              {crumb.name}
            </button>
          </span>
        ))}
      </nav>

      <div className="armyv3-detail-title-row">
        <div className="armyv3-detail-title">
          <h2>Naoruzanje: {selectedNodeName}</h2>
          <span className={`state-badge ${isHoldingScope ? 'confederation' : 'member'}`}>{resolveNodeTypeLabel(selectedNode)}</span>
          {selectedNode.isDefault ? <span className="state-badge member">Default grupa</span> : null}
        </div>

        <div className="armyv3-detail-actions">
          <button type="button" className="button primary" onClick={() => onBuyWeapon(selectedNode)}>
            {selectedNode.isArmyRoot ? 'Naruci naoruzanje' : `Naruci za: ${selectedNodeName}`}
          </button>
          {selectedNode.isArmyRoot ? null : (
            <>
              <button type="button" className="button ghost" onClick={() => onEditGroup(selectedNode)}>
                Izmeni cvor
              </button>
              {selectedNode.type === 'holding' ? (
                <button type="button" className="button ghost" onClick={() => onCreateChild(selectedNode)}>
                  Dodaj podgrupu
                </button>
              ) : null}
              <button
                type="button"
                className="button ghost"
                title={
                  selectedNode.type === 'holding'
                    ? 'Pretvori holding grupu u jedinicu (naoruzanje podstabla se upija, podcvorovi se brisu)'
                    : 'Pretvori jedinicu u holding grupu i rasporedi njeno naoruzanje u nove jedinice'
                }
                onClick={() => onConvertGroup(selectedNode)}
              >
                {selectedNode.type === 'holding' ? 'Pretvori u jedinicu' : 'Pretvori u holding'}
              </button>
              <button
                type="button"
                className="button ghost"
                disabled={Boolean(groupTransferBlockReason)}
                title={groupTransferBlockReason || 'Prebaci ovaj cvor sa celim podstablom u drugu vojsku'}
                onClick={() => onGroupArmyTransfer(selectedNode)}
              >
                Prebaci u drugu vojsku
              </button>
              <button
                type="button"
                className="button secondary"
                disabled={Boolean(deleteError)}
                title={deleteError}
                onClick={() => onDeleteGroup(selectedNode)}
              >
                Obrisi cvor
              </button>
            </>
          )}
        </div>
      </div>

      <div className="armyv3-detail-stats">
        {nodeStats.map((stat) => (
          <article key={stat.key} className="armyv3-detail-stat">
            <span>{stat.label}</span>
            <strong>{stat.value}</strong>
          </article>
        ))}
      </div>
    </header>
  );
}

export default ArmyNodeDetailHeader;
