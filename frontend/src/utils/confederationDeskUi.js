import { memberRightsRows } from './memberRightsUi.js';

const RIGHTS_DEMAND = 'confederation_rights_demand';
const RULE_KEYS = {
  un: ['unAllowed'],
  army: ['armyAllowed', 'armyLimit'],
  weapons: ['weaponLimits'],
  universities: ['universityControl'],
  foreign: ['foreignAutonomy']
};

function demandsByMember(record, stateId) {
  const group = (decisions) => {
    const result = new Map();
    for (const decision of decisions ?? []) {
      const member = String(decision.payload?.memberId ?? '');
      if (decision.kind !== RIGHTS_DEMAND || Number(decision.stateId) !== Number(stateId) || !member) continue;
      if (!result.has(member)) result.set(member, []);
      result.get(member).push(decision);
    }
    return result;
  };
  const pending = [...(record?.pending ?? [])].sort((a, b) => a.expiresTurn - b.expiresTurn || a.id - b.id);
  return { pending: group(pending), recent: group(record?.recent) };
}

function compareMemberDemand(rights, request) {
  if (!rights || !request) return [];
  const ruleChanges = request.rules ?? {};
  const proposed = {
    ...rights,
    ...ruleChanges,
    contributionPercent: request.contributionPercent ?? rights.contributionPercent
  };
  if (ruleChanges.weaponLimits && typeof ruleChanges.weaponLimits === 'object') {
    proposed.weaponLimits = { ...rights.weaponLimits, ...ruleChanges.weaponLimits };
  }
  const current = new Map(memberRightsRows(rights).map((row) => [row.key, row]));
  const requested = new Map(memberRightsRows(proposed).map((row) => [row.key, row]));
  if (Object.hasOwn(ruleChanges, 'weaponLimits') && !requested.has('weapons') && proposed.armyAllowed) {
    requested.set('weapons', { label: 'Teško naoružanje', value: 'Bez posebnih limita' });
  }
  return [...requested].filter(([key]) => key === 'contribution'
    ? request.contributionPercent != null
    : RULE_KEYS[key]?.some((rule) => Object.hasOwn(ruleChanges, rule)))
    .map(([key, row]) => ({ key, label: row.label, current: current.get(key)?.value ?? '—', requested: row.value }));
}

function confederationDeskPath(simulationId, stateId, destination, memberId) {
  const query = new URLSearchParams(destination === 'members'
    ? { tab: 'relations', panel: 'confederation' } : { tab: 'economy', view: 'confederation', kfEconomy: destination });
  if (memberId != null) query.set('kfMember', memberId);
  return `/simulations/${simulationId}/states/${stateId}?${query}`;
}

export { compareMemberDemand, confederationDeskPath, demandsByMember };
