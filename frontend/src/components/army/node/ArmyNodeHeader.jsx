import { useMemo } from 'react';
import UnitSymbol from '../../units/UnitSymbol';
import ArmyNodeTrail from '../ArmyNodeTrail';
import ArmyNodeActions from './ArmyNodeActions';
import WeaponBrief from '../weapons/WeaponBrief';
import { resolveFormationBadge } from '../../../utils/armyFormationUi';
import { buildNodeFormation, formatFillWithShortage, resolveFillTone } from '../../../utils/armyNodeFormationUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { formatWeaponStat } from '../../../utils/procurementUi';
import { describeSymbol, resolveGroupSymbolSpec } from '../../../utils/unitSymbolUi';

function resolveNodeTypeLabel(node) {
  if (node.isArmyRoot) return 'Cijela vojska';
  if (node.branchKind) return 'Vid vojske (nije na mapi)';
  return node.type === 'holding' ? 'Grupa' : 'Jedinica';
}

function resolveFacts(node, childCount, formation) {
  const direct = Number(node.directTotalWeaponCount ?? 0);
  const isGrouping = node.isArmyRoot || node.type === 'holding';
  const personnel = Number(node.totalPersonnel ?? node.personnel ?? 0);
  return [
    { key: 'weapons', label: 'Naoružanje', value: `${formatRoundedNumber(node.totalWeaponCount ?? 0)} kom`, hint: isGrouping && direct > 0 ? `bez podređenih ${formatRoundedNumber(direct)}` : '' },
    { key: 'points', label: 'Poeni', value: formatWeaponStat(node.points ?? 0) },
    { key: 'personnel', label: 'Ljudstvo', value: formatRoundedNumber(personnel), hint: personnel > 0 ? `${formatRoundedNumber(node.totalSoldiers ?? 0)} sa puškom` : '' },
    // Popuna po formacijskoj tablici (REQ-SW-323, REQ-SW-1503); šta tačno fali kaže tabela kategorija.
    formation?.fillRatio == null ? null : {
      key: 'fill', label: 'Popuna', value: formatFillWithShortage(formation.fillRatio, formation.missing), tone: resolveFillTone(formation.fillRatio),
      hint: !isGrouping ? (node.autoRefill ? 'automatska' : '')
        : formation.unitsShort > 0 ? `nepopunjeno ${formatRoundedNumber(formation.unitsShort)} od ${formatRoundedNumber(formation.unitCount)} jed.` : ''
    },
    isGrouping ? { key: 'children', label: 'Podređenih', value: formatRoundedNumber(childCount) } : null,
    // Lokacija (REQ-SW-352): najblizi grad jedinici ili tezistu holdinga.
    node.isArmyRoot ? null : { key: 'location', label: 'Lokacija', value: node.locationName ?? (node.isDefault ? 'Glavni grad (glavna rezerva)' : '-') }
  ].filter(Boolean);
}

// Sazeto zaglavlje izabranog cvora: putanja, naslov sa akcijama i cinjenice u jednoj liniji (REQ-SW-483), pa nalaz sa radnjom i
// tabela kategorija (REQ-SW-1435). Nista nije sklopljeno (REQ-SW-1503).
function ArmyNodeHeader({ commandCenter, nodeActions, isSaving = false, activeCategory = null, onSelectCategory, extraAction = null, missingNode, incomingByNode, renewal, onWornChange, army, resolveOrderLink }) {
  const { childGroups, index, selectedNode } = commandCenter;
  const formation = useMemo(() => buildNodeFormation(index, selectedNode), [index, selectedNode]);
  const formationBadge = resolveFormationBadge(selectedNode);
  const symbolSpec = selectedNode.isArmyRoot ? null : resolveGroupSymbolSpec(selectedNode, commandCenter.stateColor);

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
        <div><dt>Vrsta</dt><dd>{resolveNodeTypeLabel(selectedNode)}{selectedNode.type === 'unit' && !selectedNode.isDefault && selectedNode.effectiveUnitTypeLabel ? <small> · {selectedNode.effectiveUnitTypeLabel}</small> : null}</dd></div>
        {resolveFacts(selectedNode, childGroups.length, formation).map((fact) => (
          <div key={fact.key}>
            <dt>{fact.label}</dt>
            <dd className={fact.tone ? `is-${fact.tone}` : undefined}>{fact.value}{fact.hint ? <small> · {fact.hint}</small> : null}</dd>
          </div>
        ))}
      </dl>

      <WeaponBrief key={`nalaz-${selectedNode.id}`} army={army} commandCenter={commandCenter} formation={formation} incomingByNode={incomingByNode} isSaving={isSaving} nodeActions={nodeActions}
        resolveOrderLink={resolveOrderLink} activeCategory={activeCategory} onSelectCategory={onSelectCategory} renewal={renewal} onWornChange={onWornChange} />
    </header>
  );
}

export default ArmyNodeHeader;
