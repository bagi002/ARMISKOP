import { useMemo } from 'react';
import UnitSymbol from '../../units/UnitSymbol';
import ArmyNodeTrail from '../ArmyNodeTrail';
import ArmyNodeActions from './ArmyNodeActions';
import ArmyNodeFormationStrip from './ArmyNodeFormationStrip';
import WeaponBrief from '../weapons/WeaponBrief';
import { resolveFormationBadge } from '../../../utils/armyFormationUi';
import { buildNodeFormation } from '../../../utils/armyNodeFormationUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { formatWeaponStat } from '../../../utils/procurementUi';
import { describeSymbol, resolveGroupSymbolSpec } from '../../../utils/unitSymbolUi';

function resolveNodeTypeLabel(node) {
  if (node.isArmyRoot) return 'Cijela vojska';
  if (node.branchKind) return 'Vid vojske (nije na mapi)';
  return node.type === 'holding' ? 'Grupa' : 'Jedinica';
}

function resolveFacts(node, childCount) {
  const direct = Number(node.directTotalWeaponCount ?? 0);
  const isGrouping = node.isArmyRoot || node.type === 'holding';
  const personnel = Number(node.totalPersonnel ?? node.personnel ?? 0);
  return [
    { key: 'weapons', label: 'Naoružanje', value: `${formatRoundedNumber(node.totalWeaponCount ?? 0)} kom`, hint: isGrouping && direct > 0 ? `bez podređenih ${formatRoundedNumber(direct)}` : '' },
    { key: 'points', label: 'Poeni', value: formatWeaponStat(node.points ?? 0) },
    { key: 'personnel', label: 'Ljudstvo', value: formatRoundedNumber(personnel), hint: personnel > 0 ? `${formatRoundedNumber(node.totalSoldiers ?? 0)} sa puškom` : '' },
    isGrouping ? { key: 'children', label: 'Podređenih', value: formatRoundedNumber(childCount) } : null,
    // Lokacija (REQ-SW-352): najblizi grad jedinici ili tezistu holdinga.
    node.isArmyRoot ? null : { key: 'location', label: 'Lokacija', value: node.locationName ?? (node.isDefault ? 'Glavni grad (glavna rezerva)' : '-') }
  ].filter(Boolean);
}

// Sazeto zaglavlje izabranog cvora: putanja, naslov sa akcijama, cinjenice u jednoj liniji, traka
// formacije i plocice kategorija (REQ-SW-483). Na Komandnom stolu prvo ide nalaz sa radnjom i tabela kategorija (REQ-SW-1435).
function ArmyNodeHeader({ commandCenter, nodeActions, isSaving = false, activeCategory = null, onSelectCategory, extraAction = null, missingNode, openFormation, incomingByNode, ledger = null, wearLedger = null, openWear = false, army, resolveOrderLink }) {
  const { childGroups, index, selectedNode } = commandCenter;
  const formation = useMemo(() => buildNodeFormation(index, selectedNode), [index, selectedNode]);
  const formationBadge = resolveFormationBadge(selectedNode);
  const symbolSpec = selectedNode.isArmyRoot ? null : resolveGroupSymbolSpec(selectedNode, commandCenter.stateColor);
  const hasUnitControls = selectedNode.type === 'unit' && !selectedNode.isDefault
    && (nodeActions.onSetGroupPersonnel || nodeActions.onSetGroupElite);
  const formationStrip = (
    <ArmyNodeFormationStrip
      compact
      node={selectedNode}
      index={index}
      formation={formation}
      isSaving={isSaving}
      onRefillNode={nodeActions.onRefillNode}
      onUpgradeNode={nodeActions.onUpgradeNode}
      onSetGroupPersonnel={nodeActions.onSetGroupPersonnel}
      onSetGroupElite={nodeActions.onSetGroupElite}
      onPullFromLessElite={nodeActions.onPullFromLessElite}
      incomingByNode={incomingByNode}
    />
  );

  return (
    <header className="army-node-head">

      <div className="army-node-title-row">
        <div className="army-node-title">
          {symbolSpec ? <UnitSymbol spec={symbolSpec} size="sm" title={describeSymbol(symbolSpec)} /> : null}
          <ArmyNodeTrail commandCenter={commandCenter} missingNode={missingNode} />
          {selectedNode.isDefault ? <span className="state-badge member">Glavna rezerva</span> : null}
          {formationBadge ? <span className={`army-readiness-badge ${formationBadge.tone}`}>{formationBadge.label}</span> : null}
        </div>
        <ArmyNodeActions commandCenter={commandCenter} isSaving={isSaving} extraAction={extraAction} hasMainAction {...nodeActions} />
      </div>

      <dl className="army-node-facts">
        <div><dt>Vrsta</dt><dd>{resolveNodeTypeLabel(selectedNode)}</dd></div>
        {resolveFacts(selectedNode, childGroups.length).map((fact) => (
          <div key={fact.key}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}{fact.hint ? <small> · {fact.hint}</small> : null}</dd>
          </div>
        ))}
      </dl>

      <>
          <WeaponBrief key={`nalaz-${selectedNode.id}`} army={army} commandCenter={commandCenter} formation={formation} incomingByNode={incomingByNode} isSaving={isSaving} nodeActions={nodeActions}
            resolveOrderLink={resolveOrderLink} activeCategory={activeCategory} onSelectCategory={onSelectCategory} />
          {formation || hasUnitControls ? (
            <details key={selectedNode.id} className="ks-army-inventory-formation" open={openFormation}>
              <summary>Formacija, popuna i ljudstvo</summary>
              {formationStrip}
            </details>
          ) : null}
          {wearLedger ? (
            <details key={`stanje-${openWear}`} className="ks-army-inventory-formation" open={openWear}>
              <summary>Zastarjelo i pohabano po kategoriji</summary>
              {wearLedger}
            </details>
          ) : null}
          {ledger ? (
            <details className="ks-army-inventory-formation">
              <summary>Poeni, udjeli i broj tipova po kategoriji</summary>
              {ledger}
            </details>
          ) : null}
        </>
    </header>
  );
}

export default ArmyNodeHeader;
