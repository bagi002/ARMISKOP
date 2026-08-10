function formatArmyGroupName(name, type) {
  const displayName = String(name ?? '');

  return type === 'unit' ? displayName.toLocaleUpperCase('sr') : displayName;
}

function resolveArmyGroupDisplayName(group) {
  return formatArmyGroupName(group?.name, group?.type);
}

export { formatArmyGroupName, resolveArmyGroupDisplayName };
