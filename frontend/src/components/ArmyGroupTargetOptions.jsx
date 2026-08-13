import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';

function ArmyTargetTypeOptions({ groups, label }) {
  if (groups.length === 0) {
    return null;
  }

  return (
    <optgroup label={`${label} (${groups.length})`}>
      {groups.map((group) => (
        <option key={group.id} value={group.id}>
          {'\u00A0\u00A0'.repeat(Math.min(Number(group.depth ?? 0), 6))}
          {resolveArmyGroupDisplayName(group)}
        </option>
      ))}
    </optgroup>
  );
}

function ArmyGroupTargetOptions({ groups }) {
  const holdingGroups = groups.filter((group) => group.type === 'holding');
  const unitGroups = groups.filter((group) => group.type === 'unit');

  return (
    <>
      <ArmyTargetTypeOptions groups={holdingGroups} label="HOLDING GRUPE" />
      <ArmyTargetTypeOptions groups={unitGroups} label="JEDINICE" />
    </>
  );
}

export default ArmyGroupTargetOptions;
