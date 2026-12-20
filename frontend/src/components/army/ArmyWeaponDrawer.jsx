import { GameModal } from '../ui';
import {
  MAX_MODERNIZATION_LEVEL,
  resolveConditionLabel,
  resolveModernizationPips,
  resolvePurchaseYearLabel,
  resolveStackLocationLabel,
  resolveStackTotalPoints,
  resolveStackUnitPoints
} from '../../utils/armyWeaponStackPresentationUi';
import { resolveReadinessBadge } from '../../utils/armyReadinessUi';
import { formatRoundedNumber } from '../../utils/displayNumber';
import { formatWeaponStat } from '../../utils/procurementUi';
import ArmyWeaponActions from './ArmyWeaponActions';

function Stat({ label, value, strong = false }) {
  return <div className={strong ? 'is-strong' : ''}><dt>{label}</dt><dd>{value}</dd></div>;
}

// Bocni panel izabranog tipa naoruzanja: podaci i akcije; Escape ili klik van zatvara (REQ-SW-271).
function ArmyWeaponDrawer({ stack, groupNameById, reserveGroupId = null, onClose, ...actions }) {
  const level = Number(stack.modernizationLevel ?? 0);
  const readiness = resolveReadinessBadge(stack);
  const runAndClose = (handler) => (target) => { onClose(); handler(target); };

  return (
    <GameModal isOpen size="side" eyebrow={stack.categoryLabel ?? stack.category} title={stack.name} onClose={onClose}>
        <div className="army-drawer-tags">
          <span className={`army-readiness-badge ${readiness.tone}`} title={readiness.title}>{readiness.label}</span>
          <span className="armyv3-mod-pips" title={`Modernizacija ${level}/${MAX_MODERNIZATION_LEVEL}`}>
            {resolveModernizationPips(level).map((isFilled, pipIndex) => <span key={pipIndex} className={isFilled ? 'is-filled' : ''} />)}
            <span className="armyv3-mod-label">MOD {level}/{MAX_MODERNIZATION_LEVEL}</span>
          </span>
        </div>
        <p className="army-drawer-location">
          <span className="ui-muted">Lokacija:</span> {resolveStackLocationLabel(stack, groupNameById)}
          {stack.isHoldingAggregated ? <small>Objedinjeno iz više izvora; akcija se primjenjuje na sve.</small> : null}
        </p>
        <dl className="army-drawer-stats">
          <Stat label="Količina" value={`${formatRoundedNumber(stack.quantity ?? 0)} kom`} strong />
          <Stat label="Ukupno poena" value={formatWeaponStat(resolveStackTotalPoints(stack))} strong />
          <Stat label="ATK" value={formatWeaponStat(stack.attack ?? 0)} />
          <Stat label="DEF" value={formatWeaponStat(stack.defense ?? 0)} />
          <Stat label="HELTH" value={formatWeaponStat(stack.health ?? 0)} />
          <Stat label="Poeni / kom" value={formatWeaponStat(resolveStackUnitPoints(stack))} />
          <Stat label="Godina" value={stack.purchaseYearLabel ?? resolvePurchaseYearLabel(stack.purchaseYear)} />
          <Stat label="Stanje" value={resolveConditionLabel(stack.conditionPercent)} />
        </dl>
        <h3 className="army-drawer-subhead">Akcije</h3>
        <ArmyWeaponActions
          stack={stack}
          reserveGroupId={reserveGroupId}
          onTransfer={runAndClose(actions.onTransfer)}
          onSendToReserve={runAndClose(actions.onSendToReserve)}
          onArmyTransfer={runAndClose(actions.onArmyTransfer)}
          onModernize={runAndClose(actions.onModernize)}
          onRetire={runAndClose(actions.onRetire)}
        />
    </GameModal>
  );
}

export default ArmyWeaponDrawer;
