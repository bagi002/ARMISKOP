import ArmyFillRing from '../ArmyFillRing';
import ArmyHoldingShortage from '../ArmyHoldingShortage';
import ArmyUnitPersonnelEditor from '../ArmyUnitPersonnelEditor';
import ArmyUnitEliteControl from './ArmyUnitEliteControl';
import { formatFillPercent } from '../../../utils/armyNodeFormationUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import { GameButton } from '../../ui';


function resolveSummary(node, formation) {
  const parts = [];
  if (node.type !== 'unit') parts.push(`${formatRoundedNumber(formation.unitCount)} jedinica sa formacijom`);
  if (formation.missing > 0) {
    parts.push(node.type === 'unit'
      ? `nedostaje ${formatRoundedNumber(formation.missing)} kom`
      : `nedostaje ${formatRoundedNumber(formation.missing)} kom u ${formatRoundedNumber(formation.unitsShort)} jedinica`);
  } else {
    parts.push('formacija je popunjena');
  }
  if (formation.excess > 0) parts.push(`visak ${formatRoundedNumber(formation.excess)} kom`);
  return parts.join(' · ');
}

// Traka formacije izabranog cvora: popunjenost, popuna i modernizacija iz Rezerve (REQ-SW-323, REQ-SW-478),
// ljudstvo jedinice (REQ-SW-467) i manjak po tipu ispod holdinga ili cijele vojske (REQ-SW-477, REQ-SW-483).
function ArmyNodeFormationStrip({
  node, index, formation, isSaving = false, onRefillNode, onUpgradeNode, onSetGroupPersonnel, onSetGroupElite, onPullFromLessElite
}) {
  const isUnit = node.type === 'unit';
  const unitControls = isUnit && !node.isDefault ? (
    <>
      {onSetGroupPersonnel ? <ArmyUnitPersonnelEditor key={node.id} unit={node} onSave={onSetGroupPersonnel} /> : null}
      {onSetGroupElite ? (
        <ArmyUnitEliteControl unit={node} isSaving={isSaving} onSetGroupElite={onSetGroupElite} onPullFromLessElite={onPullFromLessElite} />
      ) : null}
    </>
  ) : null;
  if (!formation) {
    return unitControls ? <section className="army-formation-strip" aria-label="Ljudstvo i elitnost jedinice">{unitControls}</section> : null;
  }

  const canRefill = formation.missing > 0;
  const typeLabel = node.isArmyRoot ? 'Sve jedinice vojske' : node.effectiveUnitTypeLabel ?? 'Bez tipa';
  const lacksRifles = Number(node.totalSoldiers ?? 0) < Number(node.totalPersonnel ?? 0);

  return (
    <section className="army-formation-strip" aria-label="Formacija i popuna">
      <div className="army-formation-main">
        <ArmyFillRing fillRatio={formation.fillRatio} size="lg" />
        <div className="army-formation-text">
          <strong>
            Popunjenost formacije {formatFillPercent(formation.fillRatio)}
            {isUnit && node.autoRefill ? <span className="army-readiness-badge is-active">Auto-popuna</span> : null}
          </strong>
          <span className="ui-muted">{typeLabel} · {resolveSummary(node, formation)}</span>
        </div>
        <div className="army-formation-actions">
          <GameButton disabled={!canRefill || isSaving} title={canRefill ? 'Prebaci najbolje naoruzanje iz Rezerve do formacijske tablice' : 'Nema nedostajuceg naoruzanja'} onClick={() => onRefillNode(node)}
          >
            Popuni iz Rezerve
          </GameButton>
          <GameButton disabled={isSaving} title="Zamijeni slabije naoruzanje u jedinicama jacim iz Rezerve, po poenu po komadu" onClick={() => onUpgradeNode(node)}
          >
            Modernizuj iz Rezerve
          </GameButton>
          {!isUnit && onPullFromLessElite ? (
            <GameButton disabled={isSaving} onClick={() => onPullFromLessElite(node)} title={node.isArmyRoot
              ? 'Kompletno presortiraj naoruzanje cijele vojske: najelitnije jedinice dobijaju najjace, pa redom'
              : 'Jedinice ovog holdinga uzimaju jace naoruzanje iz manje elitnih jedinica, od najelitnije; slabije ide njima'}
            >
              {node.isArmyRoot ? 'Presortiraj vojsku po elitnosti' : 'Uzmi jace iz manje elitnih'}
            </GameButton>
          ) : null}
        </div>
      </div>

      {unitControls}
      {!isUnit && formation.missing > 0 ? (
        <details className="army-formation-shortage">
          <summary>Manjak po tipu naoruzanja ispod ovog cvora</summary>
          <ArmyHoldingShortage index={index} holdingId={node.isArmyRoot ? null : node.id} />
        </details>
      ) : null}
      {lacksRifles ? (
        <p className="ui-muted army-formation-note">
          Mjesto za ostalo naoruzanje racuna se samo po vojnicima sa puskom; visak ide u Rezervu. Dopuni puske da bi jedinice mogle da prime ostalo.
        </p>
      ) : null}
    </section>
  );
}

export default ArmyNodeFormationStrip;
