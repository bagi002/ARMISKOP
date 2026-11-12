import { collectUnits } from './armyHierarchyPolicy.js';

// Vidovi vojske (REQ-SW-470): holding na vrhu vojske (KoV, RV i PVO, RM) koji nije formacija; ne ulazi u
// sablon naziva ni u broj nivoa i ne prikazuje se na mapi.
const ARMY_BRANCHES = Object.freeze([
  { key: 'ground', label: 'Kopnena vojska', short: 'KoV' },
  { key: 'air', label: 'Ratno vazduhoplovstvo i PVO', short: 'RV i PVO' },
  { key: 'navy', label: 'Ratna mornarica', short: 'RM' }
]);
const BRANCH_BY_KEY = new Map(ARMY_BRANCHES.map((branch) => [branch.key, branch]));
const AIR_UNIT_TYPES = new Set(['aviation', 'helicopter', 'air_defense']);
// Vidovi koje general obavezno drzi u svakoj vojsci.
const REQUIRED_BRANCHES = Object.freeze(['ground', 'air']);

function normalizeBranchKind(value) {
  return BRANCH_BY_KEY.has(value) ? value : null;
}

function resolveBranchLabel(kind) {
  return BRANCH_BY_KEY.get(kind)?.short ?? '';
}

// Vid jedinice po tipu: avijacija, helikopteri i PVO u RV i PVO, sve ostalo u KoV.
function resolveUnitBranch(unitType) {
  return AIR_UNIT_TYPES.has(unitType) ? 'air' : 'ground';
}

// Vid holdinga: RV i PVO samo kada su sve njegove jedinice vazduhoplovne ili PVO.
function resolveGroupBranch(hierarchy, node) {
  if (node.type !== 'holding') return resolveUnitBranch(node.unitType);
  const units = collectUnits(hierarchy, node);
  return units.length && units.every((unit) => resolveUnitBranch(unit.unitType) === 'air') ? 'air' : 'ground';
}

export { ARMY_BRANCHES, REQUIRED_BRANCHES, normalizeBranchKind, resolveBranchLabel, resolveGroupBranch, resolveUnitBranch };
