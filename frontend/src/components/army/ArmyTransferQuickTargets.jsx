import { useMemo } from 'react';
import { resolveArmyGroupDisplayName } from '../../utils/armyGroupNameUi';
import { readRecentTargetIds } from '../../utils/armyQuickTransferUi';

// Precice cilja u modalu premjestanja: Rezerva i poslednji ciljevi koristeni u ovoj vojsci (REQ-SW-484).
function ArmyTransferQuickTargets({ armyId, groups, reserveGroupId, targetGroupId, onPick }) {
  const targets = useMemo(() => {
    const byId = new Map(groups.map((group) => [Number(group.id), group]));
    const reserve = byId.get(Number(reserveGroupId)) ?? null;
    const recent = readRecentTargetIds(armyId)
      .filter((groupId) => groupId !== Number(reserveGroupId) && byId.has(groupId))
      .map((groupId) => byId.get(groupId));
    return [
      ...(reserve ? [{ group: reserve, label: 'Rezerva' }] : []),
      ...recent.map((group) => ({ group, label: resolveArmyGroupDisplayName(group) }))
    ];
  }, [armyId, groups, reserveGroupId]);

  if (targets.length === 0) return null;

  return (
    <div className="army-quick-targets" aria-label="Precice cilja">
      <span className="muted-text">Brzi cilj:</span>
      {targets.map(({ group, label }) => (
        <button
          key={group.id}
          type="button"
          className={`army-quick-chip${Number(targetGroupId) === Number(group.id) ? ' active' : ''}`}
          onClick={() => onPick(String(group.id))}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default ArmyTransferQuickTargets;
