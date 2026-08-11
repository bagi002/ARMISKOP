const uppercaseArmyGroupTypes = new Set(['holding', 'unit']);

function formatArmyGroupName(name, type) {
  const displayName = String(name ?? '');

  return uppercaseArmyGroupTypes.has(type) ? displayName.toLocaleUpperCase('sr') : displayName;
}

function resolveArmyGroupDisplayName(group) {
  return formatArmyGroupName(group?.name, group?.type);
}

export { formatArmyGroupName, resolveArmyGroupDisplayName };
