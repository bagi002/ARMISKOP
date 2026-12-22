import { categoryLabelByValue } from './simulationUnUi';

// Prikaz clanica UN (REQ-SW-208): inicijali, oznake ogranicenja, sortiranje i pretraga.
const UN_MEMBER_SORTS = Object.freeze([
  { key: 'name', label: 'Naziv' },
  { key: 'budget', label: 'Budžet' },
  { key: 'armyPoints', label: 'Poeni vojski' },
  { key: 'violations', label: 'Prekršaji' }
]);

function resolveInitials(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function listRestrictionChips(complianceRow) {
  if (!complianceRow) return [];
  if (complianceRow.marketPurchaseBan) return ['Zabrana kupovine'];
  return (complianceRow.blockedCategories ?? []).map((categoryValue) => categoryLabelByValue[categoryValue] ?? categoryValue);
}

function memberSortValue(member, complianceRow, sortKey) {
  if (sortKey === 'budget') return Number(member.budget ?? 0);
  if (sortKey === 'armyPoints') return Number(complianceRow?.armyPoints ?? 0);
  if (sortKey === 'violations') return Number(complianceRow?.violationCount ?? 0);
  return 0;
}

const EXPULSION_MISSING_REASON = 'Nema važeće rezolucije ciljane na ovu članicu.';

function resolveMemberExpulsionResolutions(member, resolutions = []) {
  if (Array.isArray(member?.expulsionResolutionNumbers)) {
    return member.expulsionResolutionNumbers.map(Number).filter(Number.isFinite);
  }
  const stateId = Number(member?.stateId);
  if (!Number.isFinite(stateId)) return [];
  const numbers = [];
  for (const resolution of resolutions ?? []) {
    if (resolution?.status !== 'adopted' || resolution?.resolutionKind === 'repeal' || resolution?.isRevoked) continue;
    const targetsState = Array.isArray(resolution.targetStateIds)
      ? resolution.targetStateIds.some((id) => Number(id) === stateId)
      : (resolution.rules ?? []).some((rule) => rule.targetScope === 'state' && Number(rule.targetStateId) === stateId);
    if (targetsState) numbers.push(Number(resolution.resolutionNumber));
  }
  return numbers;
}

function formatExpulsionResolutionList(resolutionNumbers = []) {
  return resolutionNumbers.map((number) => `#${number}`).join(', ');
}

function arrangeMembers(members, complianceByStateId, sortKey, query) {
  const normalizedQuery = String(query ?? '').trim().toLowerCase();
  return (members ?? [])
    .filter((member) => !normalizedQuery || String(member.stateName ?? '').toLowerCase().includes(normalizedQuery))
    .map((member) => ({ member, complianceRow: complianceByStateId.get(Number(member.stateId)) }))
    .sort((left, right) => {
      if (sortKey === 'name') return String(left.member.stateName).localeCompare(String(right.member.stateName));
      return memberSortValue(right.member, right.complianceRow, sortKey) - memberSortValue(left.member, left.complianceRow, sortKey);
    });
}

export {
  EXPULSION_MISSING_REASON,
  UN_MEMBER_SORTS,
  arrangeMembers,
  formatExpulsionResolutionList,
  listRestrictionChips,
  resolveInitials,
  resolveMemberExpulsionResolutions
};
