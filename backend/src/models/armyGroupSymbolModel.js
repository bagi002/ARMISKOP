import { buildHierarchy, collectUnits } from '../../../shared/weapons/armyHierarchyPolicy.js';
import { resolveDominantUnitTypes } from '../../../shared/weapons/unitFormationPolicy.js';
import { planArmyGroupNames } from '../../../shared/weapons/unitNamingPolicy.js';
import { toNamingNode } from './armyGroupNamingModel.js';

// Polja NATO oznake po grupi (REQ-SW-333): nivo i broj iz sablona, izvedeni i dominantni tipovi.
// Plan naziva se racuna nad svim grupama vojske, pa se broj poklapa sa stranom vojske.
function resolveGroupSymbolFields(groupRows) {
  const rowsByArmyId = new Map();
  for (const row of groupRows) {
    const armyId = Number(row.army_id);
    if (!rowsByArmyId.has(armyId)) rowsByArmyId.set(armyId, []);
    rowsByArmyId.get(armyId).push(row);
  }

  const fieldsByGroupId = new Map();
  for (const rows of rowsByArmyId.values()) {
    const nodes = rows.map(toNamingNode);
    const plan = planArmyGroupNames(nodes);
    const hierarchy = buildHierarchy(nodes);
    for (const node of nodes) {
      const entry = plan.get(String(node.id));
      fieldsByGroupId.set(node.id, {
        nameLevel: entry?.level ?? null,
        nameNumber: entry?.number ?? null,
        unitType: entry?.unitType ?? null,
        dominantUnitTypes: node.isDefault ? [] : resolveDominantUnitTypes(collectUnits(hierarchy, node))
      });
    }
  }
  return fieldsByGroupId;
}

export { resolveGroupSymbolFields };
