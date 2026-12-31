import { resolveConcession } from '../../../shared/confederation/concessionGainPolicy.js';
import { effectiveWeaponLimits, normalizeWeaponLimits } from '../../../shared/confederation/weaponLimitPolicy.js';
import { MAX_MEMBER_ARMY_LIMIT } from '../../../shared/confederation/memberRulesPolicy.js';
import { resolveUniversityControl } from '../../../shared/confederation/universityControlPolicy.js';
import { resolveForeignAutonomy } from '../../../shared/confederation/foreignAutonomyPolicy.js';

// Limiti po tipu kao tekst polja: '' = bez limita (REQ-SW-754).
function weaponLimitFields(rules) {
  return Object.fromEntries(Object.entries(effectiveWeaponLimits(rules) ?? {})
    .map(([category, limit]) => [category, limit === null ? '' : String(limit)]));
}

// Kartica "Pravila republika" (REQ-SW-611 / REQ-SW-669 / REQ-SW-813): UN/vojska/univerziteti; stav clanice se samo prikazuje.
function buildRuleDrafts(members) {
  return (members ?? []).map((member) => ({
    stateId: member.stateId,
    name: member.name,
    saved: member,
    unAllowed: Boolean(member.unAllowed),
    armyAllowed: Boolean(member.armyAllowed),
    armyLimit: member.armyLimit === null || member.armyLimit === undefined ? '' : String(member.armyLimit),
    weaponLimits: weaponLimitFields(member),
    universityControl: resolveUniversityControl(member),
    foreignAutonomy: resolveForeignAutonomy(member),
    weaponCounts: member.weaponCounts ?? {},
    powerBias: Number.isFinite(Number(member.powerBias)) ? Number(member.powerBias) : 0,
    independenceDesire: Number.isFinite(Number(member.independenceDesire))
      ? Number(member.independenceDesire)
      : 40,
    armyCount: Number(member.armyCount) || 0,
    soldierCount: Number(member.soldierCount) || 0,
    isUnMember: Boolean(member.isUnMember)
  }));
}

function validateRuleDrafts(drafts) {
  const badLimit = drafts.find((draft) => draft.armyAllowed && draft.armyLimit !== ''
    && !(Number.isInteger(Number(draft.armyLimit)) && Number(draft.armyLimit) >= 0 && Number(draft.armyLimit) <= MAX_MEMBER_ARMY_LIMIT));
  if (badLimit) {
    return `${badLimit.name}: limit vojnika je cijeli broj od 0 do ${MAX_MEMBER_ARMY_LIMIT.toLocaleString('sr-RS')} (prazno = bez ograničenja).`;
  }
  for (const draft of drafts) {
    const weapons = normalizeWeaponLimits(draft.weaponLimits);
    if (weapons.error) return `${draft.name}: ${weapons.error}`;
  }
  return '';
}

function draftsToPayload(drafts) {
  return drafts.map((draft) => ({
    stateId: draft.stateId,
    unAllowed: draft.unAllowed,
    armyAllowed: draft.armyAllowed,
    armyLimit: draft.armyAllowed && draft.armyLimit !== '' ? Number(draft.armyLimit) : null,
    weaponLimits: normalizeWeaponLimits(draft.weaponLimits).limits ?? null,
    universityControl: draft.universityControl,
    foreignAutonomy: draft.foreignAutonomy
  }));
}

// Promjena odnosa po nacrtu (REQ-SW-1517); null kad nacrt nije ispravan ili ništa ne mijenja.
function rulesRelationChange(draft) {
  if (!draft.saved || validateRuleDrafts([draft])) return null;
  const [rules] = draftsToPayload([draft]);
  const { gain, relationDelta } = resolveConcession(draft.saved, { ...rules, contributionPercent: draft.saved.contributionPercent }, { balance: draft.saved.concessionBalance });
  return gain ? relationDelta : null;
}

function describeRuleRow(draft) {
  const soldiers = Number(draft.soldierCount) || 0;
  const parts = [`${soldiers.toLocaleString('sr-RS')} vojnika`, `${draft.armyCount} ${draft.armyCount === 1 ? 'vojska' : 'vojski'}`];
  if (draft.isUnMember) parts.push('članica UN');
  const limit = draft.armyLimit === '' ? null : Number(draft.armyLimit);
  if (!draft.armyAllowed && draft.armyCount > 0) parts.push('postojeće vojske ostaju');
  else if (limit !== null && soldiers > limit) parts.push('iznad limita: nova regrutacija nije moguća');
  if (!draft.unAllowed && draft.isUnMember) parts.push('članstvo ostaje');
  return parts.join(' · ');
}

export {
  buildRuleDrafts,
  describeRuleRow,
  draftsToPayload,
  rulesRelationChange,
  validateRuleDrafts,
  weaponLimitFields
};
