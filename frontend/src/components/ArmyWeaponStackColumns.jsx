import ArmyActionMenu from './ArmyActionMenu';
import ArmyFillBar from './army/ArmyFillBar';
import { buildWeaponActions } from '../utils/armyWeaponActionUi';
import {
  MAX_MODERNIZATION_LEVEL,
  resolveConditionLabel,
  resolveModernizationPips,
  resolvePurchaseYearLabel,
  resolveStackLocationLabel,
  resolveStackTotalPoints,
  resolveStackUnitPoints
} from '../utils/armyWeaponStackPresentationUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { formatWeaponStat } from '../utils/procurementUi';
import { resolveReadinessBadge, resolveShortReadinessLabel } from '../utils/armyReadinessUi';

function StackNameCell({ stack, deadEndIds, hideReadiness }) {
  const modernizationLevel = Number(stack.modernizationLevel ?? 0);
  const readinessBadge = resolveReadinessBadge(stack);
  const isActive = (stack.readiness ?? 'active') === 'active';
  const needsReplacement = Boolean(deadEndIds) && (stack.sourceStacks ?? [stack]).some(({ id }) => deadEndIds.has(Number(id)));
  return (
    <div className="armyv3-stack-name">
      <strong>{stack.name}</strong>
      <span className="armyv3-mod-pips" aria-label={`Modernizacija ${modernizationLevel}/${MAX_MODERNIZATION_LEVEL}`}>
        {resolveModernizationPips(modernizationLevel).map((isFilled, pipIndex) => (
          <span key={`${stack.id}-pip-${pipIndex}`} className={isFilled ? 'is-filled' : ''} aria-hidden="true" />
        ))}
      </span>
      {needsReplacement ? <span className="army-readiness-badge is-replace" title="Za obnovu, a modernizacija više ne pomaže">za zamjenu</span> : null}
      {isActive || hideReadiness ? null : (
        <span className={`army-readiness-badge ${readinessBadge.tone}`}>{resolveShortReadinessLabel(stack)}</span>
      )}
    </div>
  );
}

function StackLocationCell({ stack, groupNameById }) {
  const label = resolveStackLocationLabel(stack, groupNameById);
  return (
    <>
      <span className="armyv3-stack-location-text" title={label}>
        {stack.isHoldingAggregated && Number(stack.sourceGroupCount ?? 0) > 1
          ? `${formatRoundedNumber(stack.sourceGroupCount)} jedinica`
          : label}
      </span>
      {stack.isHoldingAggregated ? <span className="armyv3-stack-merged" aria-label="objedinjeno iz više izvora">⧉</span> : null}
    </>
  );
}

function StackQuantityCell({ stack, maxQuantity }) {
  const quantity = Number(stack.quantity ?? 0);
  return (
    <div className="armyv3-quantity-cell">
      <strong>{formatRoundedNumber(quantity)}</strong>
      <ArmyFillBar ratio={maxQuantity > 0 ? quantity / maxQuantity : 0} label="Udio količine" showLabel={false} />
    </div>
  );
}

const numeric = (key, label, render) => ({ key, label, sortable: true, className: 'is-numeric', render });
const SUMMARY_COLUMNS = new Set(['name', 'location', 'quantity', 'unitPoints', 'totalPoints', 'conditionPercent', 'open']);

// Kolone tabele tipova naoruzanja jedne kategorije (REQ-SW-271, REQ-SW-484); sortira roditelj preko sort/onSortChange.
// Sažeti prikaz na Komandnom stolu ostavlja i poene po komadu, bez otvaranja tehničkih podataka (REQ-SW-1329).
function buildStackColumns({ deadEndIds, groupNameById, hideReadiness, isSaving, maxQuantity, reserveGroupId, stackActions }) {
  return [
    { key: 'name', label: 'Naoružanje', sortable: true, render: (stack) => <StackNameCell stack={stack} deadEndIds={deadEndIds} hideReadiness={hideReadiness} /> },
    { key: 'location', label: 'Lokacija', cellClassName: () => 'armyv3-stack-location', render: (stack) => <StackLocationCell stack={stack} groupNameById={groupNameById} /> },
    numeric('quantity', 'Količina', (stack) => <StackQuantityCell stack={stack} maxQuantity={maxQuantity} />),
    numeric('attack', 'ATK', (stack) => formatWeaponStat(stack.attack ?? 0)),
    numeric('defense', 'DEF', (stack) => formatWeaponStat(stack.defense ?? 0)),
    numeric('health', 'HELTH', (stack) => formatWeaponStat(stack.health ?? 0)),
    numeric('unitPoints', 'Poeni / kom', (stack) => formatWeaponStat(resolveStackUnitPoints(stack))),
    numeric('totalPoints', 'Ukupno poena', (stack) => <strong>{formatWeaponStat(resolveStackTotalPoints(stack))}</strong>),
    numeric('purchaseYear', 'Godina', (stack) => stack.purchaseYearLabel ?? resolvePurchaseYearLabel(stack.purchaseYear)),
    numeric('modernizationLevel', 'Modernizacija', (stack) => `MOD ${Number(stack.modernizationLevel ?? 0)}/3`),
    numeric('conditionPercent', 'Stanje', (stack) => resolveConditionLabel(stack.conditionPercent)),
    {
      key: 'open',
      label: 'Akcije',
      cellClassName: () => 'armyv3-row-quick',
      render: (stack) => <ArmyActionMenu title={`Akcije: ${stack.name}`} disabled={isSaving}
        items={buildWeaponActions(stack, stackActions, isSaving, reserveGroupId)} />
    }
  ];
}

export { buildStackColumns, SUMMARY_COLUMNS };
