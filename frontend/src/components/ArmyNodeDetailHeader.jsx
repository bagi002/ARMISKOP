import { Link } from 'react-router-dom';
import { resolveGroupDeleteError } from '../utils/armyCommandCenterUi';
import { resolveGroupTransferBlockReason } from '../utils/armyCrossTransferUi';
import { resolveFormationAction, resolveFormationBadge } from '../utils/armyFormationUi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import ArmyActionMenu from './ArmyActionMenu';
import ArmyNodeCategoryPoints from './ArmyNodeCategoryPoints';
import ArmyUnitCapacityPanel from './army/ArmyUnitCapacityPanel';
import UnitSymbol from './units/UnitSymbol';
import { describeSymbol, resolveGroupSymbolSpec } from '../utils/unitSymbolUi';

function resolveNodeTypeLabel(node) {
  if (node.isArmyRoot) {
    return 'Cela vojska';
  }

  if (node.branchKind) {
    return 'Vid vojske (nije na mapi)';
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
  onGroupArmyTransfer,
  onSetGroupFormation,
  onRefillGroup,
  onUpgradeGroup,
  onSetGroupPersonnel
}) {
  const { breadcrumb, childGroups, selectNode, selectedNode } = commandCenter;
  const isHoldingScope = selectedNode.isArmyRoot || selectedNode.type === 'holding';
  const deleteError = selectedNode.isArmyRoot ? '' : resolveGroupDeleteError(selectedNode, childGroups.length);
  const groupTransferBlockReason = selectedNode.isArmyRoot
    ? ''
    : resolveGroupTransferBlockReason(selectedNode, commandCenter.index.groups);
  const selectedNodeName = resolveArmyGroupDisplayName(selectedNode);
  const formationBadge = resolveFormationBadge(selectedNode);
  const formationAction = resolveFormationAction(selectedNode);
  const symbolSpec = selectedNode.isArmyRoot ? null : resolveGroupSymbolSpec(selectedNode, commandCenter.stateColor);

  const nodeStats = [
    { key: 'total', label: 'Naoruzanje', value: `${formatRoundedNumber(selectedNode.totalWeaponCount ?? 0)} kom` },
    { key: 'direct', label: 'Direktno u cvoru', value: `${formatRoundedNumber(selectedNode.directTotalWeaponCount ?? 0)} kom` },
    { key: 'points', label: 'Poeni', value: formatRoundedNumber(selectedNode.points ?? 0) },
    { key: 'personnel', label: 'Ljudstvo', value: formatRoundedNumber(selectedNode.totalPersonnel ?? selectedNode.personnel ?? 0) },
    { key: 'children', label: 'Podcvorova', value: formatRoundedNumber(childGroups.length) },
    // Lokacija (REQ-SW-352): najblizi grad jedinici ili tezistu holdinga.
    { key: 'location', label: 'Lokacija', value: selectedNode.locationName ?? (selectedNode.isDefault ? 'Glavni grad (Rezerva)' : '-') }
  ];

  return (
    <header className="armyv3-detail-head">
      {breadcrumb.length > 1 ? <nav className="armyv3-breadcrumb" aria-label="Putanja izabranog cvora">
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
      </nav> : null}

      <div className="armyv3-detail-title-row">
        <div className="armyv3-detail-title">
          {symbolSpec ? <UnitSymbol spec={symbolSpec} size="lg" title={describeSymbol(symbolSpec)} /> : null}
          <h2>{selectedNodeName}</h2>
          <span className={`state-badge ${isHoldingScope ? 'confederation' : 'member'}`}>{resolveNodeTypeLabel(selectedNode)}</span>
          {selectedNode.isDefault ? <span className="state-badge member">Default grupa</span> : null}
          {formationBadge ? (
            <span className={`army-readiness-badge ${formationBadge.tone}`}>{formationBadge.label}</span>
          ) : null}
        </div>

        <div className="armyv3-detail-actions">
          {formationAction && !formationAction.disabledReason ? (
            <button
              type="button"
              className="button secondary"
              title={formationAction.title}
              onClick={() => onSetGroupFormation(selectedNode, formationAction.action)}
            >
              {formationAction.label}
            </button>
          ) : null}
          {selectedNode.isArmyRoot ? null : (
            <ArmyActionMenu
              label="Uredi cvor"
              items={[
                { key: 'edit', icon: '✎', label: 'Izmeni', description: 'Naziv (sablon), nadredjena grupa, tip i ljudstvo', onClick: () => onEditGroup(selectedNode) },
                selectedNode.type === 'holding'
                  ? {
                    key: 'child',
                    icon: '+',
                    label: 'Dodaj podgrupu',
                    description: 'Nova grupa ili jedinica ispod ove',
                    disabledReason: selectedNode.canAddChild === false ? 'Najvise 4 nivoa ispod vojske' : '',
                    onClick: () => onCreateChild(selectedNode)
                  }
                  : null,
                {
                  key: 'convert',
                  icon: '⇅',
                  label: selectedNode.type === 'holding' ? 'Pretvori u jedinicu' : 'Pretvori u holding',
                  description: selectedNode.type === 'holding'
                    ? 'Naoruzanje podstabla se upija, podcvorovi se brisu'
                    : 'Naoruzanje se rasporedjuje u nove jedinice',
                  onClick: () => onConvertGroup(selectedNode)
                },
                { key: 'army', icon: '➜', label: 'Prebaci u drugu vojsku', description: 'Ceo cvor sa podstablom i naoruzanjem', disabledReason: groupTransferBlockReason, onClick: () => onGroupArmyTransfer(selectedNode) },
                formationAction?.disabledReason
                  ? { key: 'formation', icon: 'R', label: formationAction.label, disabledReason: formationAction.disabledReason, onClick: () => {} }
                  : null,
                { key: 'delete', icon: '✕', label: 'Obrisi cvor', description: 'Brise se samo prazan cvor', tone: 'is-danger', disabledReason: deleteError, onClick: () => onDeleteGroup(selectedNode) }
              ]}
            />
          )}
          {!selectedNode.isArmyRoot && selectedNode.locationName ? (
            <Link className="button secondary" to={`/simulations/${commandCenter.simulationId}/map?unit=${selectedNode.id}`}>
              Prikazi na mapi
            </Link>
          ) : null}
          {selectedNode.isArmyRoot ? null : (
            <button type="button" className="button primary" onClick={() => onBuyWeapon(selectedNode)}>
              Naruci za ovaj cvor
            </button>
          )}
        </div>
      </div>

      <dl className="armyv3-detail-stats">
        {nodeStats.map((stat) => (
          <div key={stat.key} className="armyv3-detail-stat">
            <dt>{stat.label}</dt>
            <dd>{stat.value}</dd>
          </div>
        ))}
      </dl>

      <ArmyNodeCategoryPoints node={selectedNode} />
      <ArmyUnitCapacityPanel
        node={selectedNode}
        index={commandCenter.index}
        onRefillGroup={onRefillGroup}
        onUpgradeGroup={onUpgradeGroup}
        onSetPersonnel={onSetGroupPersonnel}
      />
    </header>
  );
}

export default ArmyNodeDetailHeader;
