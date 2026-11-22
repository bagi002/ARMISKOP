function collectDescendantIds(groups, rootGroupId) {
  const childIdsByParentId = new Map();

  for (const group of groups) {
    if (group.parentGroupId === null) {
      continue;
    }

    if (!childIdsByParentId.has(group.parentGroupId)) {
      childIdsByParentId.set(group.parentGroupId, []);
    }

    childIdsByParentId.get(group.parentGroupId).push(group.id);
  }

  const descendantIds = [];
  const pending = [...(childIdsByParentId.get(rootGroupId) ?? [])];

  while (pending.length > 0) {
    const groupId = pending.pop();
    descendantIds.push(groupId);
    pending.push(...(childIdsByParentId.get(groupId) ?? []));
  }

  return descendantIds;
}

function collectAncestorIds(groups, groupId) {
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const ancestorIds = [];
  let current = groupById.get(groupId);

  while (current && current.parentGroupId !== null) {
    ancestorIds.push(current.parentGroupId);
    current = groupById.get(current.parentGroupId);
  }

  return ancestorIds;
}

function resolveGroupAvailability(group, groups) {
  if (group.engagedBattleId !== null) {
    return { selectable: false, reason: `Vec angazovana u bitci "${group.engagedBattleName}"` };
  }

  if (group.hasEngagedDescendant) {
    return { selectable: false, reason: 'Sadrzi jedinicu koja je vec angazovana' };
  }

  if (group.totalQuantity === 0) {
    return { selectable: false, reason: 'Nema naoruzanja' };
  }

  if (group.type === 'holding' && collectDescendantIds(groups, group.id).length === 0) {
    return { selectable: false, reason: 'Holding bez podredjenih jedinica' };
  }

  return { selectable: true, reason: '' };
}

// Za izbor se prikazuju samo dostupne grupe; nedostupan holding ostaje kao nadredjeni red
// samo ako ima dostupnog potomka, da bi se sacuvala hijerarhija.
function filterAvailableGroups(groups) {
  const selectableIds = new Set(groups.filter((group) => resolveGroupAvailability(group, groups).selectable).map((group) => group.id));
  return groups.filter((group) => selectableIds.has(group.id)
    || collectDescendantIds(groups, group.id).some((descendantId) => selectableIds.has(descendantId)));
}

function filterAvailableForces(forces) {
  return forces
    .map((force) => ({
      ...force,
      armies: force.armies
        .map((army) => ({ ...army, groups: filterAvailableGroups(army.groups) }))
        .filter((army) => army.groups.length > 0)
    }))
    .filter((force) => force.armies.length > 0);
}

function toggleGroupSelection(selectedGroupIds, group, groups) {
  const selected = new Set(selectedGroupIds);

  if (selected.has(group.id)) {
    selected.delete(group.id);
    return [...selected];
  }

  for (const relatedId of [...collectDescendantIds(groups, group.id), ...collectAncestorIds(groups, group.id)]) {
    selected.delete(relatedId);
  }

  selected.add(group.id);

  return [...selected];
}

function summarizeSelection(selectedGroupIds, forces) {
  const selected = new Set(selectedGroupIds);
  const summary = { unitCount: 0, unUnitCount: 0, quantity: 0, points: 0, groundOccupationQuantity: 0, groups: [] };

  for (const force of forces) {
    for (const army of force.armies) {
      for (const group of army.groups) {
        if (!selected.has(group.id)) {
          continue;
        }

        summary.unitCount += 1;
        summary.unUnitCount += force.isUnContingent ? 1 : 0;
        summary.quantity += group.totalQuantity;
        summary.points += group.totalPoints;
        summary.groundOccupationQuantity += group.groundOccupationQuantity;
        summary.groups.push({
          ...group,
          armyName: army.name,
          stateName: force.stateName,
          isUnContingent: Boolean(force.isUnContingent)
        });
      }
    }
  }

  return summary;
}

function validateSelection(summary) {
  if (summary.unitCount === 0) {
    return 'Izaberi najmanje jednu jedinicu ili holding grupu.';
  }

  if (summary.quantity === 0) {
    return 'Izabrane jedinice nemaju nijedno sredstvo naoruzanja.';
  }

  if (summary.groundOccupationQuantity === 0) {
    return 'Strana mora imati bar jedno kopneno sredstvo: oklopna vozila ili tenkove.';
  }

  return '';
}

export { collectAncestorIds, collectDescendantIds, filterAvailableForces, filterAvailableGroups, resolveGroupAvailability, summarizeSelection, toggleGroupSelection, validateSelection };
